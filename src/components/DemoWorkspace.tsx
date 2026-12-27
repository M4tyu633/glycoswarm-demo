"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { converge, reconstruct } from "../demo/engine";
import source from "../demo/source-data.json";

const AnatomyMap = dynamic(() => import("./AnatomyMap"), {
  ssr: false,
  loading: () => <div className="map-loading">Loading the 3D map…</div>,
});
const colours: Record<string, string> = {
  renal: "#76f8dc",
  retinal: "#9bc4fb",
  neuropathy: "#efb071",
  cardiovascular: "#de99ff",
};
const labels: Record<string, [string, string]> = {
  egfr: ["eGFR", "mL/min/1.73m²"],
  uacr_mg_g: ["UACR", "mg/g"],
  creatinine_mg_dl: ["Creatinine", "mg/dL"],
  systolic_bp: ["Systolic BP", "mmHg"],
  years_with_diabetes: ["Diabetes duration", "years"],
  a1c_percent: ["HbA1c", "%"],
  ldl_mg_dl: ["LDL", "mg/dL"],
  hdl_mg_dl: ["HDL", "mg/dL"],
  triglycerides_mg_dl: ["Triglycerides", "mg/dL"],
};
const descriptions: Record<string, string> = {
  renal:
    "The kidney specialist reads filtration, albumin and creatinine measurements.",
  retinal:
    "The retinal specialist uses blood pressure and diabetes duration. It does not analyze retinal images.",
  neuropathy:
    "The nerve specialist reads diabetes duration and HbA1c from the same patient panel.",
  cardiovascular:
    "The cardiovascular specialist reads the lipid panel independently of the other agents.",
};
const format = (value: number) => Number(value.toFixed(2)).toString();

export default function DemoWorkspace() {
  const [sample, setSample] = useState(0);
  const [selected, setSelected] = useState(0);
  const [missing, setMissing] = useState<string[]>([]);
  const [phase, setPhase] = useState(3);
  const [panel, setPanel] = useState<"evidence" | "method">("evidence");
  const timer = useRef<ReturnType<typeof setTimeout>[]>([]);
  const patient = source.samples[sample];
  const contract = source.contracts[selected];
  const results = source.contracts.map((item) =>
    reconstruct(patient, item, source.cohort, missing.includes(item.id)),
  );
  const result = results[selected];
  const synthesis = converge(results);
  const activeColour = colours[contract.id];
  function finish() {
    timer.current.forEach(clearTimeout);
    timer.current = [];
    setPhase(3);
  }
  function run() {
    finish();
    setReplayed(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase(2);
      timer.current = [setTimeout(() => setPhase(3), 550)];
      return;
    }
    setPhase(0);
    timer.current = [
      setTimeout(() => setPhase(1), 350),
      setTimeout(() => setPhase(2), 1050),
      setTimeout(() => setPhase(3), 1700),
    ];
  }
  function chooseSample(index: number) {
    finish();
    setReplayed(false);
    setSample(index);
  }
  const [measurementsOpen, showMeasurements] = useState(false);
  const [replayed, setReplayed] = useState(false);
  const branchButtons = useRef<HTMLDivElement>(null);
  const count = synthesis.evidence_count;
  const available = count + " of 4 specialists available";
  const steps = [
    "Reading sample inputs",
    "Tracing four specialists",
    "Combining results",
    replayed ? "Complete · " + available : available,
  ];
  function chooseBranch(index: number, reveal = false) {
    if (index < 0) return;
    setSelected(index);
    setPanel("evidence");
    if (reveal && window.matchMedia("(max-width:1120px)").matches) {
      branchButtons.current?.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }
  // Portfolio links can open a specific piece of evidence or replay the sample.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sampleNumber = Number(params.get("sample"));
    const branch = source.contracts.findIndex(
      (item) => item.id === params.get("specialist"),
    );
    const frame = requestAnimationFrame(() => {
      if (
        Number.isInteger(sampleNumber) &&
        sampleNumber > 0 &&
        sampleNumber <= source.samples.length
      ) {
        setSample(sampleNumber - 1);
      }
      if (branch >= 0) chooseBranch(branch, true);
      if (params.get("run") === "1") run();
    });
    return () => {
      cancelAnimationFrame(frame);
      timer.current.forEach(clearTimeout);
    };
  }, []);

  const activeStyle = { "--branch": activeColour } as CSSProperties;
  return (
    <main className="swarm-app" id="main" style={activeStyle} data-step={phase}>
      <header className="swarm-nav">
        <a href="/" className="swarm-brand" aria-label="GlycoSwarm home">
          <svg
            width="34"
            height="34"
            aria-hidden="true"
            className="swarm-brand-mark"
            fill="none"
            viewBox="0 0 40 40"
            stroke="currentColor"
            strokeWidth="2.4"
          >
            {[0, 45, 90, 135].map((angle) => (
              <ellipse
                key={angle}
                cx="20"
                cy="20"
                rx="7"
                ry="18"
                transform={"rotate(" + angle + " 20 20)"}
              />
            ))}
          </svg>
          Glyco<span>Swarm</span>
        </a>
        <span className="swarm-nav-note">Research demo</span>
        <a href="https://matthewlabrador.vercel.app/work/glycoswarm-ai">
          About the project ↗
        </a>
      </header>
      <aside className="swarm-demo-notice">
        <strong>Sample data only</strong> Fixed calculations, no live AI or
        clinical recommendations.
      </aside>
      <header className="swarm-heading">
        <h1>Explore a sample case</h1>
        <div className="swarm-run">
          <button onClick={run} disabled={phase < 3} type="button">
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="currentColor"
            >
              <path d="M2 1l11 6L2 13z" />
            </svg>
            {phase < 3 ? "Running…" : replayed ? "Run again" : "Run sample"}
          </button>
          <p role="status">{steps[phase]}</p>
        </div>
      </header>
      <div className="swarm-workspace">
        <aside className="patient-panel" aria-label="Sample measurements">
          <div className="panel-label">
            <span>Sample case</span>
            <span>NHANES</span>
          </div>
          <label htmlFor="sample-patient" className="sr-only">
            Choose a sample
          </label>
          <select
            id="sample-patient"
            value={sample}
            onChange={(event) => chooseSample(Number(event.target.value))}
          >
            {source.samples.map((item, index) => (
              <option value={index} key={item.patient_id}>
                Sample {String(index + 1).padStart(2, "0")} · {item.age} years ·{" "}
                {item.sex}
              </option>
            ))}
          </select>
          <button
            className="lab-toggle"
            aria-expanded={measurementsOpen}
            aria-controls="measurements"
            type="button"
            onClick={() => showMeasurements(!measurementsOpen)}
          >
            {measurementsOpen ? "Hide measurements" : "View all measurements"}
            <span aria-hidden="true">{measurementsOpen ? "−" : "+"}</span>
          </button>
          <div id="measurements" data-open={measurementsOpen}>
            <div className="patient-demographics">
              <span>
                <strong>{patient.age}</strong>years
              </span>
              <span>
                <strong>{patient.sex}</strong>recorded sex
              </span>
              <span>
                <strong>{format(patient.a1c_percent)}</strong>HbA1c %
              </span>
            </div>
            <h2>Lab results</h2>
            <p className="panel-intro">
              Highlighted values are the inputs for the{" "}
              {contract.name.toLowerCase()} specialist.
            </p>
            <dl className="patient-labs">
              {Object.entries(labels).map(([field, [name, unit]]) => (
                <div
                  key={field}
                  data-relevant={contract.fields.includes(field)}
                >
                  <dt>
                    {name}
                    <small>{unit}</small>
                    {contract.fields.includes(field) && (
                      <span className="sr-only">Selected input</span>
                    )}
                  </dt>
                  <dd>
                    {format(Number(patient[field as keyof typeof patient]))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
        <section className="anatomy-panel" aria-label="Explore specialists">
          <div className="panel-label">
            <span>Specialists</span>
            <span>Choose a branch</span>
          </div>
          <div className="anatomy-stage">
            <div className="anatomy-orbit" aria-hidden="true" />
            <AnatomyMap
              results={results}
              colours={colours}
              active={contract.id}
              onSelect={(key) =>
                chooseBranch(
                  source.contracts.findIndex((item) => item.id === key),
                  true,
                )
              }
            />
            <span className="anatomy-caption" data-progress={phase < 3}>
              {phase < 3
                ? steps[phase]
                : "Drag to rotate · Choose a specialist"}
            </span>
          </div>
          <div
            className="specialist-buttons"
            role="group"
            aria-label="Select a specialist"
            ref={branchButtons}
          >
            {source.contracts.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-controls="evidence"
                aria-pressed={selected === index}
                data-offline={missing.includes(item.id)}
                style={{ "--branch": colours[item.id] } as CSSProperties}
                onClick={() => chooseBranch(index, true)}
              >
                <strong>{item.name}</strong>
                <span>
                  {missing.includes(item.id)
                    ? "Unavailable"
                    : phase < 2
                      ? "Reading…"
                      : results[index].risk_score!.toFixed(2) + " demo index"}
                </span>
              </button>
            ))}
          </div>
        </section>
        <section
          className="evidence-panel"
          id="evidence"
          aria-labelledby="evidence-title"
        >
          <div className="selected-branch">
            <div className="panel-label">
              <span>Selected specialist</span>
              <span>0{selected + 1} / 04</span>
            </div>
            <h2 id="evidence-title" aria-live="polite">
              {contract.name}
            </h2>
            <p className="panel-intro">{descriptions[contract.id]}</p>
            <div
              className="evidence-tabs"
              role="group"
              aria-label="Evidence detail"
            >
              <button
                type="button"
                aria-pressed={panel === "evidence"}
                onClick={() => setPanel("evidence")}
              >
                Input &amp; output
              </button>
              <button
                type="button"
                aria-pressed={panel === "method"}
                onClick={() => setPanel("method")}
              >
                How it works
              </button>
            </div>
            {panel === "evidence" ? (
              <div className="evidence-detail" key={contract.id + "-" + sample}>
                <div className="demo-index">
                  <span>Dataset-relative demo index</span>
                  <strong>
                    {result.available
                      ? phase < 2
                        ? "—"
                        : result.risk_score!.toFixed(2)
                      : "—"}
                  </strong>
                  <p>
                    {result.available
                      ? "This index shows relative position in the sample dataset. It does not measure disease probability."
                      : "This specialist is offline. Its result is excluded."}
                  </p>
                </div>
                <dl className="contract-values">
                  {Object.entries(result.input_labs).map(([field, value]) => (
                    <div key={field}>
                      <dt>{labels[field][0]}</dt>
                      <dd>
                        {format(value)} <small>{labels[field][1]}</small>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : (
              <div className="method-detail">
                <p>
                  Each measurement is ranked against the archived samples. The
                  calculation reverses the ranks for eGFR and HDL, then takes
                  the highest adjusted rank as the demo index.
                </p>
                <pre>
                  {result.code_used || "This specialist is unavailable."}
                </pre>
                <p>
                  The original agents generated scoring code. This demo uses the
                  same fixed formula on every run.
                </p>
              </div>
            )}
          </div>
          <div className="availability">
            <label className="failure-switch">
              <input
                type="checkbox"
                checked={missing.includes(contract.id)}
                onChange={() => {
                  finish();
                  setReplayed(false);
                  setMissing((previous) =>
                    previous.includes(contract.id)
                      ? previous.filter((key) => key !== contract.id)
                      : [...previous, contract.id],
                  );
                }}
              />
              <span>Simulate this specialist being unavailable</span>
            </label>
            <div className="synthesis-card" aria-live="polite">
              <span className="swarm-overline">Synthesis</span>
              <div>
                <strong>
                  {phase < 3 ? "—" : count}
                  <small>/4</small>
                </strong>
                <span>
                  specialist outputs
                  <br />
                  available
                </span>
              </div>
              <p>
                {phase < 3
                  ? steps[phase]
                  : count === 4
                    ? "All four specialists contributed."
                    : count === 0
                      ? "All specialists are offline. No results to combine."
                      : "Offline specialists are left out of the combined result."}
              </p>
              {count < 4 && (
                <button
                  type="button"
                  className="restore"
                  onClick={() => {
                    finish();
                    setReplayed(false);
                    setMissing([]);
                  }}
                >
                  Restore all specialists ↺
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
      <section className="swarm-explainer">
        <div>
          <p className="swarm-overline">AMD Developer Hackathon</p>
          <h2>How GlycoSwarm works</h2>
        </div>
        <div>
          <p>
            I designed a LangGraph workflow that sends each specialist only the
            measurements it needs. The four branches run in parallel. If a
            service stops responding, the other branches can still finish.
          </p>
          <details>
            <summary>
              What’s in this demo?<span aria-hidden="true">+</span>
            </summary>
            <p>
              The NHANES samples, specialist inputs and 3D map come from the
              original project. The hackathon servers are offline. This version
              calculates demo indices in your browser and leaves missing results
              empty.
            </p>
          </details>
        </div>
      </section>
      <footer className="swarm-footer">
        <span>GlycoSwarm AI</span>
        <span>Matthew Labrador &amp; team</span>
        <a href="https://matthewlabrador.vercel.app/">Portfolio ↗</a>
      </footer>
    </main>
  );
}
