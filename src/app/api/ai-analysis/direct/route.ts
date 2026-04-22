import { NextResponse } from 'next/server'
import OpenAI from 'openai'
import { GoogleGenerativeAI } from '@google/generative-ai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
})

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

export const maxDuration = 120

interface SerperResult {
  position: number
  title: string
  link: string
  snippet: string
  source: string
  date?: string
}

interface WebEvidence {
  provider: 'serper'
  enabled: boolean
  query: string
  totalResults: number
  potentialMatchCount: number
  matches: Array<{
    title: string
    link: string
    snippet: string
    source: string
    matchScore: number
    potentialConceptMatch: boolean
    potentialReason: string
  }>
}

interface DirectAnalysisReport {
  title: string
  summary: string
  problemObjectiveAlignment: {
    rating: 'Strong' | 'Moderate' | 'Weak'
    explanation: string
  }
  clarityCoherence: string
  researchGap: string
  noveltyAssessment: {
    rating: 'Low' | 'Moderate' | 'High'
    explanation: string
  }
  methodologyEvaluation: string
  technicalFeasibility: {
    rating: 'Feasible' | 'Challenging'
    reasoning: string
  }
  riskAnalysis: string[]
  ethicalSafetyConsiderations: string[]
  strengths: string[]
  weaknesses: string[]
  recommendations: string[]
  webGroundedAssessment: {
    rating: 'Low' | 'Moderate' | 'High'
    explanation: string
  }
  evidenceBasedFindings: string[]
}

function sanitizeText(value: string, maxLength: number): string {
  return value
    .trim()
    .substring(0, maxLength)
    .replace(/[<>]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x09\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
}

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/\b[a-z][a-z'-]*[a-z]\b/g) || []).filter(w => w.length > 2)
}

function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function calculateOverlapScore(a: string, b: string): number {
  const aSet = new Set(tokenize(a))
  const bSet = new Set(tokenize(b))
  if (aSet.size === 0 || bSet.size === 0) return 0

  let overlap = 0
  for (const word of aSet) {
    if (bSet.has(word)) overlap++
  }

  const ratioA = overlap / aSet.size
  const ratioB = overlap / bSet.size
  return Math.round(((ratioA * 0.7) + (ratioB * 0.3)) * 100)
}

async function serperSearchGoogle(query: string, numResults = 20): Promise<SerperResult[]> {
  const apiKey = process.env.SERPER_API_KEY
  if (!apiKey || apiKey === 'your_serper_api_key_here') {
    return []
  }

  const response = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: numResults, gl: 'us', hl: 'en' }),
  })

  if (!response.ok) {
    throw new Error(`Serper Google failed: ${response.status}`)
  }

  const data = await response.json()
  const organic = data.organic || []
  return organic.map((result: any, index: number) => ({
    position: index + 1,
    title: result.title || '',
    link: result.link || '',
    snippet: result.snippet || '',
    source: result.displayedLink || result.link || '',
    date: result.date || undefined,
  }))
}

async function serperSearchScholar(query: string, numResults = 20): Promise<SerperResult[]> {
  const apiKey = process.env.SERPER_API_KEY
  if (!apiKey || apiKey === 'your_serper_api_key_here') {
    return []
  }

  const response = await fetch('https://google.serper.dev/scholar', {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: numResults }),
  })

  if (!response.ok) {
    throw new Error(`Serper Scholar failed: ${response.status}`)
  }

  const data = await response.json()
  const organic = data.organic || []
  return organic.map((result: any, index: number) => ({
    position: index + 1,
    title: result.title || '',
    link: result.link || '',
    snippet: result.snippet || '',
    source: result.publicationInfo?.summary || result.displayedLink || '',
    date: result.publicationInfo?.summary?.match(/\d{4}/)?.[0] || undefined,
  }))
}

async function buildWebEvidence(title: string): Promise<WebEvidence> {
  const hasSerper = !!process.env.SERPER_API_KEY && process.env.SERPER_API_KEY !== 'your_serper_api_key_here'
  const query = title.replace(/^bu thematic area:\s*/i, '').trim()

  if (!hasSerper) {
    return {
      provider: 'serper',
      enabled: false,
      query,
      totalResults: 0,
      potentialMatchCount: 0,
      matches: [],
    }
  }

  const [googleResult, scholarResult] = await Promise.allSettled([
    serperSearchGoogle(`"${query}" thesis OR research OR study`, 20),
    serperSearchScholar(query, 20),
  ])

  const combined = [
    ...(googleResult.status === 'fulfilled' ? googleResult.value : []),
    ...(scholarResult.status === 'fulfilled' ? scholarResult.value : []),
  ]

  const deduped = new Map<string, SerperResult>()
  for (const result of combined) {
    if (result.link && !deduped.has(result.link)) {
      deduped.set(result.link, result)
    }
  }

  const scored = Array.from(deduped.values()).map(result => {
    const normalizedQuery = normalizeForCompare(query)
    const normalizedTitle = normalizeForCompare(result.title)
    const normalizedSnippet = normalizeForCompare(result.snippet)
    const normalizedCandidate = `${normalizedTitle} ${normalizedSnippet}`.trim()

    const scoreFromTitle = calculateOverlapScore(query, result.title)
    const scoreFromSnippet = calculateOverlapScore(query, result.snippet)

    const phraseContained =
      (normalizedQuery.length >= 15 && normalizedCandidate.includes(normalizedQuery)) ||
      (normalizedTitle.length >= 15 && normalizedQuery.includes(normalizedTitle))

    const queryTokens = tokenize(query)
    const candidateTokens = new Set(tokenize(`${result.title} ${result.snippet}`))
    const matchedKeywordCount = queryTokens.filter(t => candidateTokens.has(t)).length
    const keywordCoverage = queryTokens.length > 0
      ? Math.round((matchedKeywordCount / queryTokens.length) * 100)
      : 0

    const matchScore = Math.round(
      (scoreFromTitle * 0.55) +
      (scoreFromSnippet * 0.2) +
      (keywordCoverage * 0.25) +
      (phraseContained ? 20 : 0)
    )

    const boundedScore = Math.max(0, Math.min(100, matchScore))
    const potentialConceptMatch = phraseContained || boundedScore >= 20

    let potentialReason = 'Low overlap with proposed title'
    if (phraseContained) {
      potentialReason = 'Direct phrase-level title overlap detected'
    } else if (boundedScore >= 20) {
      potentialReason = '20%+ overlap suggests a possible concept match'
    } else if (keywordCoverage >= 55) {
      potentialReason = 'High keyword coverage with proposed concept title'
    } else if (boundedScore >= 42) {
      potentialReason = 'Moderate-to-high semantic/title overlap'
    }

    return {
      title: result.title,
      link: result.link,
      snippet: result.snippet,
      source: result.source,
      matchScore: boundedScore,
      potentialConceptMatch,
      potentialReason,
    }
  })
    .sort((a, b) => b.matchScore - a.matchScore)



  return {
    provider: 'serper',
    enabled: true,
    query,
    totalResults: scored.length,
    potentialMatchCount: scored.filter(m => m.potentialConceptMatch).length,
    matches: scored,
  }
}

function extractJson(text: string): any {
  const firstBrace = text.indexOf('{')
  const lastBrace = text.lastIndexOf('}')

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('AI response did not contain valid JSON object markers')
  }

  const jsonText = text.slice(firstBrace, lastBrace + 1)
  return JSON.parse(jsonText)
}

function normalizeReport(title: string, data: any): DirectAnalysisReport {
  const asArray = (value: any): string[] => {
    if (Array.isArray(value)) return value.map(v => String(v)).filter(Boolean)
    if (typeof value === 'string' && value.trim().length > 0) return [value.trim()]
    return []
  }

  const report: DirectAnalysisReport = {
    title,
    summary: String(data.summary || ''),
    problemObjectiveAlignment: {
      rating: (['Strong', 'Moderate', 'Weak'].includes(data?.problemObjectiveAlignment?.rating)
        ? data.problemObjectiveAlignment.rating
        : 'Moderate') as 'Strong' | 'Moderate' | 'Weak',
      explanation: String(data?.problemObjectiveAlignment?.explanation || ''),
    },
    clarityCoherence: String(data.clarityCoherence || ''),
    researchGap: String(data.researchGap || ''),
    noveltyAssessment: {
      rating: (['Low', 'Moderate', 'High'].includes(data?.noveltyAssessment?.rating)
        ? data.noveltyAssessment.rating
        : 'Moderate') as 'Low' | 'Moderate' | 'High',
      explanation: String(data?.noveltyAssessment?.explanation || ''),
    },
    methodologyEvaluation: String(data.methodologyEvaluation || ''),
    technicalFeasibility: {
      rating: (['Feasible', 'Challenging'].includes(data?.technicalFeasibility?.rating)
        ? data.technicalFeasibility.rating
        : 'Feasible') as 'Feasible' | 'Challenging',
      reasoning: String(data?.technicalFeasibility?.reasoning || ''),
    },
    riskAnalysis: asArray(data.riskAnalysis),
    ethicalSafetyConsiderations: asArray(data.ethicalSafetyConsiderations),
    strengths: asArray(data.strengths),
    weaknesses: asArray(data.weaknesses),
    recommendations: asArray(data.recommendations),
    webGroundedAssessment: {
      rating: (['Low', 'Moderate', 'High'].includes(data?.webGroundedAssessment?.rating)
        ? data.webGroundedAssessment.rating
        : 'Moderate') as 'Low' | 'Moderate' | 'High',
      explanation: String(data?.webGroundedAssessment?.explanation || ''),
    },
    evidenceBasedFindings: asArray(data.evidenceBasedFindings),
  }

  return report
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { title, concept } = body || {}

    if (!title || typeof title !== 'string') {
      return NextResponse.json({ error: 'title is required' }, { status: 400 })
    }

    if (!concept || typeof concept !== 'string' || concept.trim().length < 50) {
      return NextResponse.json({ error: 'concept is required and must be at least 50 characters' }, { status: 400 })
    }

    const safeTitle = sanitizeText(title, 500)
    const safeConcept = sanitizeText(concept, 20000)
    const webEvidence = await buildWebEvidence(safeTitle)

    const webEvidenceText = webEvidence.matches.length > 0
      ? webEvidence.matches.map((m, idx) => (
        `${idx + 1}. Title: ${m.title}\n   URL: ${m.link}\n   MatchScore: ${m.matchScore}%\n   Snippet: ${m.snippet}`
      )).join('\n\n')
      : 'No web matches found from SERPER or SERPER is not configured.'

    const prompt = [
      'You are an expert academic research evaluator.',
      'Analyze the proposed study and return only a valid JSON object (no markdown, no code block, no extra text).',
      'Use this exact JSON shape and key names:',
      '{',
      '  "summary": "string",',
      '  "problemObjectiveAlignment": { "rating": "Strong|Moderate|Weak", "explanation": "string" },',
      '  "clarityCoherence": "string",',
      '  "researchGap": "string",',
      '  "noveltyAssessment": { "rating": "Low|Moderate|High", "explanation": "string" },',
      '  "methodologyEvaluation": "string",',
      '  "technicalFeasibility": { "rating": "Feasible|Challenging", "reasoning": "string" },',
      '  "riskAnalysis": ["string", "..."],',
      '  "ethicalSafetyConsiderations": ["string", "..."],',
      '  "strengths": ["string", "..."],',
      '  "weaknesses": ["string", "..."],',
      '  "recommendations": ["string", "..."],',
      '  "webGroundedAssessment": { "rating": "Low|Moderate|High", "explanation": "string" },',
      '  "evidenceBasedFindings": ["string", "..."]',
      '}',
      'Rules:',
      '- Be specific and actionable.',
      '- Make summary detailed but easy to understand (5-7 sentences).',
      '- Include concrete risks and practical recommendations.',
      '- Return at least 6 recommendation items with actionable language.',
      '- Return at least 5 evidenceBasedFindings items with concise, concrete observations.',
      '- Use the web evidence to estimate whether the concept likely already exists online.',
      '- If web evidence is weak, state uncertainty clearly instead of overclaiming.',
      '- Do not include any keys outside the schema above.',
      '',
      `Title: "${safeTitle}"`,
      `Concept: "${safeConcept}"`,
      '',
      'Web Evidence (SERPER title-based search):',
      `SERPER Enabled: ${webEvidence.enabled ? 'Yes' : 'No'}`,
      `Search Query: "${webEvidence.query}"`,
      `Potential Matches: ${webEvidence.potentialMatchCount}`,
      webEvidenceText,
    ].join('\n')

    let parsed: any = null
    let lastError: unknown = null

    if (process.env.OPENAI_API_KEY) {
      try {
        const completion = await openai.chat.completions.create({
          model: 'gpt-4.1-mini',
          messages: [
            {
              role: 'system',
              content: 'Return strict JSON only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
          max_completion_tokens: 2200,
        })

        const text = completion.choices[0]?.message?.content || ''
        parsed = extractJson(text)
      } catch (error) {
        lastError = error
      }
    }

    if (!parsed && process.env.GEMINI_API_KEY) {
      try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
        const result = await model.generateContent(prompt)
        const text = result.response.text() || ''
        parsed = extractJson(text)
      } catch (error) {
        lastError = error
      }
    }

    if (!parsed) {
      console.error('[Direct AI Analysis] No provider succeeded:', lastError)
      return NextResponse.json(
        { error: 'Failed to generate direct AI analysis' },
        { status: 500 }
      )
    }

    const report = normalizeReport(safeTitle, parsed)

    return NextResponse.json({
      success: true,
      report,
      webEvidence,
      generatedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[Direct AI Analysis] Error:', error)
    return NextResponse.json(
      { error: 'Unexpected error while generating direct analysis' },
      { status: 500 }
    )
  }
}
