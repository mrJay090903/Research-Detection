"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Sparkles, AlertTriangle, Globe, ExternalLink } from "lucide-react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts"

type DirectAnalysisReport = {
  title: string
  summary: string
  problemObjectiveAlignment: {
    rating: "Strong" | "Moderate" | "Weak"
    explanation: string
  }
  clarityCoherence: string
  researchGap: string
  noveltyAssessment: {
    rating: "Low" | "Moderate" | "High"
    explanation: string
  }
  methodologyEvaluation: string
  technicalFeasibility: {
    rating: "Feasible" | "Challenging"
    reasoning: string
  }
  riskAnalysis: string[]
  ethicalSafetyConsiderations: string[]
  strengths: string[]
  weaknesses: string[]
  recommendations: string[]
  webGroundedAssessment: {
    rating: "Low" | "Moderate" | "High"
    explanation: string
  }
  evidenceBasedFindings: string[]
}

type WebEvidence = {
  provider: "serper"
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

export default function DirectAnalysisReportPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [report, setReport] = useState<DirectAnalysisReport | null>(null)
  const [webEvidence, setWebEvidence] = useState<WebEvidence | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState("section-1")
  const [generatedAt, setGeneratedAt] = useState<string>("")

  useEffect(() => {
    const run = async () => {
      try {
        const raw = sessionStorage.getItem("directAiAnalysisData")
        if (!raw) {
          setError("No direct analysis input found. Please go back and submit title/concept first.")
          setIsLoading(false)
          return
        }

        const payload = JSON.parse(raw)
        sessionStorage.removeItem("directAiAnalysisData")

        const response = await fetch("/api/ai-analysis/direct", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: payload.title,
            concept: payload.concept,
          }),
        })

        if (!response.ok) {
          const data = await response.json().catch(() => ({}))
          throw new Error(data.error || `Failed to generate report (${response.status})`)
        }

        const data = await response.json()
        setReport(data.report)
        setWebEvidence(data.webEvidence || null)
        setGeneratedAt(data.generatedAt || new Date().toISOString())
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to generate direct AI analysis report")
      } finally {
        setIsLoading(false)
      }
    }

    run()
  }, [])

  const renderList = (items: string[]) => {
    if (!items || items.length === 0) {
      return <p className="text-slate-600">No items provided.</p>
    }

    return (
      <ul className="list-disc pl-6 space-y-2 text-slate-700">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    )
  }

  const renderPdfList = (items: string[]) => {
    if (!items || items.length === 0) {
      return <p className="pdf-muted">No items provided.</p>
    }

    return (
      <ol className="pdf-list">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ol>
    )
  }

  const getRatingStyle = (value: string) => {
    if (value === "Strong" || value === "High" || value === "Feasible") {
      return "bg-green-100 text-green-800 border-green-200"
    }
    if (value === "Moderate" || value === "Challenging") {
      return "bg-amber-100 text-amber-800 border-amber-200"
    }
    return "bg-red-100 text-red-800 border-red-200"
  }

  const potentialMatches = (webEvidence?.matches || []).filter(m => m.potentialConceptMatch)

  const toPercent = (value: string) => {
    if (value === "Strong" || value === "High" || value === "Feasible") return 82
    if (value === "Moderate" || value === "Challenging") return 56
    return 28
  }

  const qualityChartData = report
    ? [
        { name: "Alignment", score: toPercent(report.problemObjectiveAlignment.rating), fill: "#4f46e5" },
        { name: "Novelty", score: toPercent(report.noveltyAssessment.rating), fill: "#059669" },
        { name: "Feasibility", score: toPercent(report.technicalFeasibility.rating), fill: "#0ea5e9" },
        { name: "Web Match", score: toPercent(report.webGroundedAssessment.rating), fill: "#f97316" },
      ]
    : []

  const webMatchDistribution = [
    { name: "Potential Match", value: potentialMatches.length, color: "#ef4444" },
    { name: "Other Results", value: Math.max(0, (webEvidence?.matches?.length || 0) - potentialMatches.length), color: "#3b82f6" },
  ]

  const sectionTabs = [
    { id: "section-1", number: 1, label: "Summary" },
    { id: "section-2", number: 2, label: "Problem-Objective Alignment" },
    { id: "section-3", number: 3, label: "Clarity & Coherence" },
    { id: "section-4", number: 4, label: "Research Gap" },
    { id: "section-5", number: 5, label: "Novelty Assessment" },
    { id: "section-6", number: 6, label: "Methodology Evaluation" },
    { id: "section-7", number: 7, label: "Technical Evaluation" },
    { id: "section-8", number: 8, label: "Results / Findings" },
    { id: "section-9", number: 9, label: "Discussion" },
    { id: "section-10", number: 10, label: "Limitations" },
    { id: "section-11", number: 11, label: "Conclusion" },
    { id: "section-12", number: 12, label: "Recommendations" },
  ]

  const activeTabMeta = sectionTabs.find(tab => tab.id === activeTab)
  const formattedGeneratedAt = new Date(generatedAt || Date.now()).toLocaleString()

  const getTabButtonClass = (isActive: boolean) =>
    isActive
      ? "w-full text-left rounded-lg border px-3 py-2.5 transition bg-indigo-600 text-white border-indigo-600 shadow-sm"
      : "w-full text-left rounded-lg border px-3 py-2.5 transition bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-700"

  const detailBlock = (label: string, value: string) => (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-sm text-slate-700 leading-relaxed">{value || "Not provided."}</p>
    </div>
  )

  const exportPdf = () => {
    if (!report) return
    window.print()
  }

  const renderActiveTabContent = () => {
    if (!report) return null

    switch (activeTab) {
      case "section-1":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">1. Summary</h3>
              <p className="mt-2 text-slate-700 leading-relaxed">{report.summary}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {detailBlock("Proposed Study", report.title)}
              {detailBlock("Web-Grounded Assessment", `${report.webGroundedAssessment.rating} - ${report.webGroundedAssessment.explanation}`)}
              {detailBlock("Key takeaway", report.evidenceBasedFindings[0] || report.recommendations[0] || "No key takeaway available.")}
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {detailBlock("Alignment summary", report.problemObjectiveAlignment.explanation)}
              {detailBlock("Novelty summary", report.noveltyAssessment.explanation)}
              {detailBlock("Technical summary", report.technicalFeasibility.reasoning)}
            </div>
          </section>
        )
      case "section-2":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">2. Problem-Objective Alignment</h3>
              <p className="mt-2 text-slate-700">
                <span className="font-semibold">{report.problemObjectiveAlignment.rating}</span> - {report.problemObjectiveAlignment.explanation}
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {detailBlock("Focus", "Check if objective directly addresses the same problem and target outcome.")}
              {detailBlock("Interpretation", "Strong alignment means the concept direction is close to existing studies.")}
            </div>
          </section>
        )
      case "section-3":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">3. Clarity & Coherence</h3>
              <p className="mt-2 text-slate-700 leading-relaxed">{report.clarityCoherence}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {detailBlock("Writing quality", "Checks if the concept is clear, logical, and easy to review.")}
              {detailBlock("Coherence signal", "Evaluates whether goals, workflow, and outputs are consistently connected.")}
            </div>
          </section>
        )
      case "section-4":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">4. Research Gap</h3>
            <p className="text-slate-700 leading-relaxed">{report.researchGap}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {detailBlock("Gap indicator", "Identifies what existing studies still do not solve.")}
              {detailBlock("Gap relevance", "Explains why closing the gap matters for the target users or context.")}
            </div>
          </section>
        )
      case "section-5":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">5. Novelty Assessment</h3>
            <p className="text-slate-700">
              <span className="font-semibold">{report.noveltyAssessment.rating}</span> - {report.noveltyAssessment.explanation}
            </p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {detailBlock("Novelty signal", "Measures originality of problem framing, context, and expected outputs.")}
              {detailBlock("Overlap risk", "Higher overlap risk means concept may need stronger differentiation.")}
              {detailBlock("Recommended direction", report.recommendations[0] || "No direction provided.")}
            </div>
          </section>
        )
      case "section-6":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">6. Methodology Evaluation</h3>
            <p className="text-slate-700 leading-relaxed">{report.methodologyEvaluation}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {detailBlock("Method readiness", "Assesses if steps, data flow, and evaluation are practical.")}
              {detailBlock("Execution clarity", "Well-defined methodology reduces implementation and review risk.")}
            </div>
          </section>
        )
      case "section-7":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">7. Technical Evaluation</h3>
            <p className="text-slate-700">
              <span className="font-semibold">{report.technicalFeasibility.rating}</span> - {report.technicalFeasibility.reasoning}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {detailBlock("Feasibility check", "Assesses if tools, data, and timeline are realistic.")}
              {detailBlock("Technical risk", "Highlights engineering risks that can affect delivery.")}
            </div>
          </section>
        )
      case "section-8":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">8. Results / Findings</h3>
            <p className="text-slate-700 leading-relaxed">Key evidence from AI analysis and web-grounded checks.</p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {detailBlock("Evidence summary", report.evidenceBasedFindings[0] || "No findings provided.")}
              {detailBlock("Observed pattern", report.evidenceBasedFindings[1] || "No additional pattern provided.")}
              {detailBlock("Research implication", report.evidenceBasedFindings[2] || "No implication provided.")}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">{renderList(report.evidenceBasedFindings)}</div>
          </section>
        )
      case "section-9":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">9. Discussion</h3>
            <p className="text-slate-700 leading-relaxed">{report.webGroundedAssessment.explanation}</p>
            <div>
              <p className="text-sm font-semibold text-slate-900 mb-2">Risk Analysis</p>
              <div className="grid gap-4 md:grid-cols-2">
                {detailBlock("Discussion note", report.riskAnalysis[0] || "No risk note provided.")}
                {detailBlock("Follow-up note", report.riskAnalysis[1] || "No second note provided.")}
              </div>
              <div className="mt-4">{renderList(report.riskAnalysis)}</div>
            </div>
          </section>
        )
      case "section-10":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">10. Limitations</h3>
            <p className="text-slate-700 leading-relaxed">Main weaknesses and constraints that can reduce originality or feasibility.</p>
            <div className="grid gap-4 md:grid-cols-2">
              {detailBlock("Limitation focus", report.weaknesses[0] || "No limitation provided.")}
              {detailBlock("Secondary limitation", report.weaknesses[1] || "No second limitation provided.")}
            </div>
            <div>{renderList(report.weaknesses)}</div>
          </section>
        )
      case "section-11":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">11. Conclusion</h3>
            <p className="text-slate-700 leading-relaxed">
              Web-grounded status: <span className="font-semibold">{report.webGroundedAssessment.rating}</span>
            </p>
            <p className="text-slate-700 leading-relaxed">{report.webGroundedAssessment.explanation}</p>
            <div>
              <p className="text-sm font-semibold text-slate-900 mb-2">Strengths</p>
              <div className="grid gap-4 md:grid-cols-2">
                {detailBlock("Best strength", report.strengths[0] || "No strength provided.")}
                {detailBlock("Additional strength", report.strengths[1] || "No second strength provided.")}
              </div>
              <div className="mt-4">{renderList(report.strengths)}</div>
            </div>
          </section>
        )
      case "section-12":
        return (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900">12. Recommendations</h3>
            <p className="text-slate-700 leading-relaxed">Actionable steps to improve originality, precision, and academic contribution.</p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {detailBlock("Immediate action", report.recommendations[0] || "No recommendation provided.")}
              {detailBlock("Next improvement", report.recommendations[1] || "No second recommendation provided.")}
              {detailBlock("Most important change", report.recommendations[2] || "No third recommendation provided.")}
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
              <p className="text-sm font-semibold text-indigo-900 mb-2">Expanded action plan</p>
              <div className="grid gap-3 md:grid-cols-2">
                {report.recommendations.map((item, index) => (
                  <div key={index} className="rounded-lg border border-indigo-100 bg-white p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Step {index + 1}</p>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed">{item}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>{renderList(report.recommendations)}</div>
          </section>
        )
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="screen-report">
        <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 shadow-sm sticky top-0 z-10">
          <div className="container mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden bg-white border border-gray-200 shadow">
                  <Image src="/assets/bu-logo.png" width={40} height={40} alt="BU Logo" className="object-cover" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Direct AI Analysis Report</h1>
                  <p className="text-sm text-slate-500">Structured 12-point evaluation</p>
                </div>
              </div>
              <Button variant="outline" onClick={() => router.push("/research-check")} className="gap-2 hover:bg-slate-100">
                <ArrowLeft className="w-4 h-4" />
                Back to Research Check
              </Button>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          {isLoading ? (
            <div className="bg-white rounded-2xl shadow-xl p-12 border border-slate-200 text-center">
              <Sparkles className="w-10 h-10 text-indigo-600 mx-auto mb-4 animate-pulse" />
              <h2 className="text-2xl font-bold text-slate-900">Analyzing Proposed Study</h2>
              <p className="text-slate-600 mt-2">Generating structured report with summary, gap, novelty, feasibility, risks, and recommendations...</p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-2xl shadow-xl p-12 border border-red-100 text-center">
              <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-slate-900">Direct AI Analysis Failed</h2>
              <p className="text-slate-600 mt-2">{error}</p>
              <div className="mt-6">
                <Button onClick={() => router.push("/research-check")} variant="outline">Return to Input</Button>
              </div>
            </div>
          ) : report ? (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm uppercase tracking-wide text-indigo-600 font-semibold">Proposed Study Title</h2>
                    <p className="text-xl font-bold text-slate-900 mt-1 max-w-4xl">{report.title}</p>
                    <p className="text-xs text-slate-500 mt-2">Generated: {formattedGeneratedAt}</p>
                  </div>
                  <div className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-full border border-indigo-100 text-sm font-semibold">
                    <Sparkles className="w-4 h-4" />
                    AI + SERPER Grounded
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Problem-Objective</p>
                  <div className={`inline-flex mt-2 px-3 py-1 rounded-full border text-sm font-semibold ${getRatingStyle(report.problemObjectiveAlignment.rating)}`}>
                    {report.problemObjectiveAlignment.rating}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Novelty</p>
                  <div className={`inline-flex mt-2 px-3 py-1 rounded-full border text-sm font-semibold ${getRatingStyle(report.noveltyAssessment.rating)}`}>
                    {report.noveltyAssessment.rating}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Feasibility</p>
                  <div className={`inline-flex mt-2 px-3 py-1 rounded-full border text-sm font-semibold ${getRatingStyle(report.technicalFeasibility.rating)}`}>
                    {report.technicalFeasibility.rating}
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Web Similarity</p>
                  <div className={`inline-flex mt-2 px-3 py-1 rounded-full border text-sm font-semibold ${getRatingStyle(report.webGroundedAssessment.rating)}`}>
                    {report.webGroundedAssessment.rating}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 no-print">
                <Button onClick={exportPdf} className="gap-2 bg-slate-900 hover:bg-slate-800 text-white">Export as PDF</Button>
                <Button variant="outline" onClick={() => setActiveTab("section-1")} className="gap-2">Reset to Summary</Button>
              </div>

              <section className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h3 className="font-bold text-slate-900">Visual Analytics</h3>
                  <p className="text-xs text-slate-500">Quick data view of quality and similarity signals</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <p className="text-sm font-semibold text-slate-800 mb-3">Research Quality Score Map</p>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={qualityChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(value: number | string) => `${value}%`} />
                          <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                            {qualityChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <p className="text-sm font-semibold text-slate-800 mb-3">Web Evidence Match Distribution</p>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={webMatchDistribution}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            innerRadius={45}
                            label={(entry) => `${entry.name}: ${entry.value}`}
                          >
                            {webMatchDistribution.map((entry, index) => (
                              <Cell key={`slice-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <aside className="xl:col-span-3 xl:sticky xl:top-24">
                  <section className="bg-white rounded-xl border border-slate-200 p-4">
                    <h3 className="font-bold text-slate-900 mb-3">Report Sections</h3>
                    <div className="space-y-2">
                      {sectionTabs.map(tab => {
                        const isActive = activeTab === tab.id
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={getTabButtonClass(isActive)}
                          >
                            <span className="font-semibold">{tab.number}. </span>
                            {tab.label}
                          </button>
                        )
                      })}
                    </div>
                  </section>
                </aside>

                <div className="xl:col-span-6 space-y-4">
                  <section className="bg-white rounded-xl border border-slate-200 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">Active Panel</p>
                    <p className="text-sm font-semibold text-slate-900 mt-1">{activeTabMeta?.label || "Section"}</p>
                  </section>
                  {renderActiveTabContent()}
                </div>

                <aside className="xl:col-span-3 xl:sticky xl:top-24">
                  <section className="bg-white rounded-xl border border-slate-200 p-5">
                    <div className="flex items-center gap-2">
                      <Globe className="w-5 h-5 text-blue-600" />
                      <h3 className="font-bold text-slate-900">Web Evidence</h3>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3">
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <p className="text-xs uppercase font-semibold text-slate-500">Potential Concept Matches</p>
                        <p className="text-sm font-semibold text-slate-800 mt-1">{webEvidence?.potentialMatchCount || 0}</p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <p className="text-xs uppercase font-semibold text-slate-500">Evaluated Results</p>
                        <p className="text-sm font-semibold text-slate-800 mt-1">{webEvidence?.totalResults || 0}</p>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <p className="text-xs uppercase font-semibold text-slate-500">Displayed Results</p>
                        <p className="text-sm font-semibold text-slate-800 mt-1">{webEvidence?.matches?.length || 0}</p>
                      </div>
                    </div>

                    {webEvidence?.enabled ? (
                      <>
                        <p className="mt-4 text-sm text-slate-700">
                          <span className="font-semibold">Search Query:</span> {webEvidence.query}
                        </p>
                        <p className="mt-2 text-sm text-slate-700">
                          <span className="font-semibold">AI Web-Grounded Assessment:</span> {report.webGroundedAssessment.rating} - {report.webGroundedAssessment.explanation}
                        </p>

                        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
                          <p className="text-sm font-semibold text-red-800">Potential Concept Matches ({potentialMatches.length})</p>
                          {potentialMatches.length > 0 ? (
                            <div className="mt-3 space-y-2 max-h-[360px] overflow-y-auto pr-1">
                              {potentialMatches.map((match, index) => (
                                <div key={index} className="bg-white border border-red-200 rounded-md p-3">
                                  <div className="flex items-start justify-between gap-3">
                                    <p className="text-sm font-semibold text-slate-900 leading-snug">{match.title}</p>
                                    <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
                                      {match.matchScore}%
                                    </span>
                                  </div>
                                  <p className="text-xs text-red-700 mt-1">{match.potentialReason}</p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 text-sm text-red-700">No strong concept match detected from current web evidence.</p>
                          )}
                        </div>

                        <div className="mt-4 space-y-3 max-h-[520px] overflow-y-auto pr-1">
                          {(webEvidence.matches || []).map((match, index) => (
                            <div key={index} className="border border-slate-200 rounded-lg p-4 bg-white">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 leading-snug">{match.title}</p>
                                  <p className="text-xs text-slate-500 mt-1">{match.source}</p>
                                </div>
                                <div className={`shrink-0 px-2.5 py-1 rounded-full border text-xs font-semibold ${match.potentialConceptMatch ? "bg-red-100 text-red-800 border-red-200" : "bg-blue-100 text-blue-800 border-blue-200"}`}>
                                  {match.matchScore}%
                                </div>
                              </div>
                              <p className="text-sm text-slate-700 mt-2 leading-relaxed">{match.snippet || "No snippet available."}</p>
                              <p className={`mt-2 text-xs font-medium ${match.potentialConceptMatch ? "text-red-700" : "text-slate-500"}`}>
                                {match.potentialReason}
                              </p>
                              <a href={match.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-700 hover:text-blue-800 mt-2 font-medium">
                                Open source
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="mt-4 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                        SERPER is not configured, so web-grounded evidence is limited. Add SERPER_API_KEY in environment variables to enable title-based web concept matching.
                      </p>
                    )}
                  </section>
                </aside>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      {report && (
        <div className="pdf-report">
          <div className="pdf-head">
            <h1>Direct AI Analysis Report</h1>
            <p><strong>Generated:</strong> {formattedGeneratedAt}</p>
            <p><strong>Proposed Study:</strong> {report.title}</p>
          </div>

          <div className="pdf-meta-grid">
            <div className="pdf-meta-card">
              <span>Problem-Objective</span>
              <strong>{report.problemObjectiveAlignment.rating}</strong>
            </div>
            <div className="pdf-meta-card">
              <span>Novelty</span>
              <strong>{report.noveltyAssessment.rating}</strong>
            </div>
            <div className="pdf-meta-card">
              <span>Technical Feasibility</span>
              <strong>{report.technicalFeasibility.rating}</strong>
            </div>
            <div className="pdf-meta-card">
              <span>Web-Grounded Assessment</span>
              <strong>{report.webGroundedAssessment.rating}</strong>
            </div>
          </div>

          <section className="pdf-section">
            <h2>1. Summary</h2>
            <p>{report.summary}</p>
            <p><strong>Key Takeaway:</strong> {report.evidenceBasedFindings[0] || report.recommendations[0] || "No key takeaway provided."}</p>
          </section>

          <section className="pdf-section">
            <h2>2. Problem-Objective Alignment</h2>
            <p><strong>Rating:</strong> {report.problemObjectiveAlignment.rating}</p>
            <p>{report.problemObjectiveAlignment.explanation}</p>
          </section>

          <section className="pdf-section">
            <h2>3. Clarity & Coherence</h2>
            <p>{report.clarityCoherence}</p>
          </section>

          <section className="pdf-section">
            <h2>4. Research Gap</h2>
            <p>{report.researchGap}</p>
          </section>

          <section className="pdf-section">
            <h2>5. Novelty Assessment</h2>
            <p><strong>Rating:</strong> {report.noveltyAssessment.rating}</p>
            <p>{report.noveltyAssessment.explanation}</p>
          </section>

          <section className="pdf-section">
            <h2>6. Methodology Evaluation</h2>
            <p>{report.methodologyEvaluation}</p>
          </section>

          <section className="pdf-section">
            <h2>7. Technical Evaluation</h2>
            <p><strong>Rating:</strong> {report.technicalFeasibility.rating}</p>
            <p>{report.technicalFeasibility.reasoning}</p>
          </section>

          <section className="pdf-section">
            <h2>8. Results / Findings</h2>
            {renderPdfList(report.evidenceBasedFindings)}
          </section>

          <section className="pdf-section">
            <h2>9. Discussion</h2>
            <p>{report.webGroundedAssessment.explanation}</p>
            <p><strong>Risk Analysis:</strong></p>
            {renderPdfList(report.riskAnalysis)}
          </section>

          <section className="pdf-section">
            <h2>10. Limitations</h2>
            {renderPdfList(report.weaknesses)}
          </section>

          <section className="pdf-section">
            <h2>11. Conclusion</h2>
            <p><strong>Web-Grounded Status:</strong> {report.webGroundedAssessment.rating}</p>
            <p>{report.webGroundedAssessment.explanation}</p>
            <p><strong>Strengths:</strong></p>
            {renderPdfList(report.strengths)}
          </section>

          <section className="pdf-section">
            <h2>12. Recommendations</h2>
            {renderPdfList(report.recommendations)}
          </section>

          <section className="pdf-section">
            <h2>Ethical & Safety Considerations</h2>
            {renderPdfList(report.ethicalSafetyConsiderations)}
          </section>

          <section className="pdf-section">
            <h2>Web Evidence (Full Results)</h2>
            <p><strong>Search Query:</strong> {webEvidence?.query || "N/A"}</p>
            <p><strong>Potential Concept Matches:</strong> {webEvidence?.potentialMatchCount || 0}</p>
            <p><strong>Total Evaluated Results:</strong> {webEvidence?.totalResults || 0}</p>

            {webEvidence?.enabled && (webEvidence?.matches?.length || 0) > 0 ? (
              <div className="pdf-table-wrap">
                <table className="pdf-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Title</th>
                      <th>Score</th>
                      <th>Potential Match</th>
                      <th>Reason</th>
                      <th>Source URL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(webEvidence?.matches || []).map((match, index) => (
                      <tr key={index}>
                        <td>{index + 1}</td>
                        <td>{match.title}</td>
                        <td>{match.matchScore}%</td>
                        <td>{match.potentialConceptMatch ? "Yes" : "No"}</td>
                        <td>{match.potentialReason}</td>
                        <td>{match.link}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="pdf-muted">SERPER web evidence is not configured or no results were returned.</p>
            )}
          </section>
        </div>
      )}

      <style jsx global>{`
        .pdf-report {
          display: none;
        }

        .pdf-list {
          margin: 6px 0 0 18px;
          padding: 0;
        }

        .pdf-list li {
          margin: 3px 0;
        }

        .pdf-muted {
          color: #6b7280;
          font-size: 12px;
        }

        @media print {
          body {
            background: white !important;
          }

          .screen-report {
            display: none !important;
          }

          .pdf-report {
            display: block !important;
            background: white;
            color: #111827;
            padding: 22px;
            font-size: 12px;
            line-height: 1.45;
          }

          .pdf-head h1 {
            margin: 0 0 8px;
            font-size: 20px;
          }

          .pdf-head p {
            margin: 2px 0;
          }

          .pdf-meta-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
            margin: 12px 0 14px;
          }

          .pdf-meta-card {
            border: 1px solid #d1d5db;
            border-radius: 8px;
            padding: 8px;
            break-inside: avoid-page;
          }

          .pdf-meta-card span {
            display: block;
            color: #4b5563;
            font-size: 11px;
            text-transform: uppercase;
            margin-bottom: 4px;
          }

          .pdf-meta-card strong {
            font-size: 13px;
          }

          .pdf-section {
            border: 1px solid #d1d5db;
            border-radius: 8px;
            padding: 10px;
            margin-bottom: 10px;
            break-inside: avoid-page;
          }

          .pdf-section h2 {
            margin: 0 0 6px;
            font-size: 14px;
          }

          .pdf-section p {
            margin: 4px 0;
          }

          .pdf-table-wrap {
            overflow: visible;
          }

          .pdf-table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 10px;
          }

          .pdf-table th,
          .pdf-table td {
            border: 1px solid #d1d5db;
            padding: 6px;
            text-align: left;
            vertical-align: top;
            word-break: break-word;
          }

          .pdf-table th {
            background: #f3f4f6;
          }
        }
      `}</style>
    </div>
  )
}
