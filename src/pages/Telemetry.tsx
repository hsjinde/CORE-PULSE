import { useEffect, type ReactNode } from "react";
import { CircleDot, Crosshair, SignalHigh, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { ChannelLegend } from "@/components/Telemetry/ChannelLegend";
import { Readout } from "@/components/Telemetry/Readout";
import { ReticleFrame } from "@/components/Telemetry/Reticle";
import { ScopeDeck } from "@/components/Telemetry/ScopeDeck";
import { SyslogFeed } from "@/components/Telemetry/SyslogFeed";
import { Typewriter } from "@/components/Telemetry/Typewriter";
import { ShaderComponent } from "@/components/ui/waves-shader";
import { useSignalClock } from "@/hooks/useSignalClock";

/**
 * Telemetry — a SRE waveform observation deck.
 *
 * This page acts as the live telemetry signal analyzer for the personal brand site.
 * It integrates a WebGL coswarp interference field quad in the background,
 * overlayed with dynamic HUD data, signal channels, and a scope deck,
 * all running on a unified requestAnimationFrame clock.
 */
/* 讀數區塊 —— useSignalClock 以 ~12fps commit,只讓真正吃 sample 的
   Readout / ChannelLegend / ScopeDeck 跟著重 render。原本掛在頁面根部,
   每 80ms 連 header、Typewriter、WebGL 容器整頁一起重跑。
   三個讀數共用同一個時鐘(一條 rAF),所以包在同一個子元件裡,不各自呼叫。
   SyslogFeed 不吃 sample,由父層建好 element 以 prop 傳入 —— element 參照不變,
   React 重 render Instruments 時會整棵跳過它。 */
function Instruments({ syslog }: { syslog: ReactNode }) {
	const sample = useSignalClock();

	return (
		<>
			{/* Mid band: live readout + syslog (left) + channel legend (right).
			    手機直排:原本 ChannelLegend / SyslogFeed 在手機上整個藏起來,
			    現在頁面可以捲動,依序疊在 Readout 下面。 */}
			<div className="my-4 flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
				<div className="pointer-events-auto flex animate-fade-in flex-col gap-3">
					<Readout sample={sample} />
					{syslog}
				</div>
				<div className="pointer-events-auto animate-fade-in">
					<ChannelLegend sample={sample} />
				</div>
			</div>

			{/* Base: the telemetry deck. */}
			<footer className="pointer-events-auto animate-rise">
				<ScopeDeck sample={sample} />
			</footer>
		</>
	);
}

export default function Telemetry() {
	/* 分頁標題 —— 同 /ask 的做法,離開時還原 */
	useEffect(() => {
		const prev = document.title;
		document.title = "telemetry | CORE PULSE";
		return () => {
			document.title = prev;
		};
	}, []);

	/* data-theme="dark" 把這一頁釘成深色孤島 —— 磷光綠 #30d158 在白底只有 1.9:1,
	   整個示波器隱喻會垮掉。真的儀器本來就永遠是黑面板。
	   屬性掛在 <main> 上,底下所有 --* token 都取到深色值,不受全站切換影響。 */
	return (
		<main
			data-theme="dark"
			className="relative min-h-dvh w-full bg-black text-white"
		>
			{/* 頁面改成 min-h-dvh、小螢幕可以捲動;背景與 CRT 疊層一律 fixed 釘在視口,
			   不隨內容拉長(shader canvas 若跟著整頁高度走,填充量會倍增)。 */}
			{/* ── Layer 0: the live WebGL field ─────────────────────────────────── */}
			<div className="fixed inset-0 z-0">
				<ShaderComponent />
			</div>

			{/* ── Layer 1: tube treatment (CRT Scanlines + Vignette + Scrims) ── */}
			<div className="scanlines pointer-events-none fixed inset-0 z-10 opacity-30" />
			<div
				className="pointer-events-none fixed inset-0 z-10"
				style={{
					background:
						"radial-gradient(120% 90% at 50% 50%, transparent 48%, rgba(5,6,8,0.65) 85%, rgba(5,6,8,0.95) 100%)",
				}}
			/>
			{/* 0.0165 = 原本的 0.03 × 舊 SVG 內層 rect 的 .55(預烘焙圖不再帶這層) */}
			<div className="grain pointer-events-none fixed inset-0 z-10 opacity-[0.0165]" />
			
			{/* Top & Bottom dark scrims for legibility */}
			<div
				className="pointer-events-none fixed inset-x-0 top-0 z-10 h-56"
				style={{
					background:
						"linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.3) 60%, transparent 100%)",
				}}
			/>
			<div
				className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-64"
				style={{
					background:
						"linear-gradient(0deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 60%, transparent 100%)",
				}}
			/>

			{/* ── Layer 2: instrument framing (Reticle brackets) ──────────────── */}
			<div className="pointer-events-none fixed inset-4 z-20 rounded-lg ring-1 ring-inset ring-beacon-400/10 sm:inset-6">
				<ReticleFrame />
			</div>

			{/* ── Layer 3: the console chrome ────────────────────────────────── */}
			{/* 在 flow 裡(relative)才撐得開頁面高度;min-h-dvh 讓大螢幕維持原本
			    header 貼頂、deck 貼底的版面。 */}
			<div className="pointer-events-none relative z-30 flex min-h-dvh flex-col justify-between p-4 sm:p-7">
				{/* Masthead */}
				{/* 手機上直排:h1 約 252px,加上右側控制區會超過 375 的可用寬度,
				    原本把 "XY · free-run" / "Return Base" 擠成逐字斷行的窄欄。
				    sm 以上恢復左右並排。 */}
				<header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
					<div className="animate-rise">
						<div className="mb-2 flex items-center gap-2 text-beacon-400">
							<CircleDot className="h-4 w-4 animate-blink" strokeWidth={1.8} />
							<span className="text-[11px] uppercase tracking-wider opacity-70">
								SRE Telemetry Center
							</span>
						</div>
						<h1 className="font-mono text-3xl font-medium tracking-tight glow-beacon sm:text-5xl">
							<Typewriter text="CORE.OSCILLON" />
						</h1>
						<p className="mt-2 max-w-xs text-balance text-[11px] uppercase tracking-wider text-dim sm:text-xs">
							Live Signal Analyser · GPU Coswarp Domain Trace
						</p>
					</div>

					{/* Navigation & Mode Plate */}
					<div className="flex flex-row gap-3 items-stretch sm:items-start whitespace-nowrap animate-rise">
						{/* Mode Plate */}
						<div className="rounded-md border border-hairline/80 bg-carbon-900/80 px-3 py-2 backdrop-blur-md">
							<div className="flex items-center gap-2">
								<SignalHigh className="h-3.5 w-3.5 text-beacon-400" strokeWidth={1.8} />
								<span className="text-[11px] uppercase tracking-wider text-chalk/80">
									XY · free-run
								</span>
							</div>
							<div className="mt-1 flex items-center gap-2 text-[11px] uppercase tracking-wider text-dim">
								<Crosshair className="h-3 w-3" strokeWidth={1.6} />
								grid 10× / 20×
							</div>
						</div>

						{/* Return to Base Button */}
						<Link
							to="/"
							className="pointer-events-auto flex min-h-11 items-center gap-1.5 rounded-md border border-hairline/80 bg-carbon-900/80 px-3 py-2 text-[11px] uppercase tracking-wider text-chalk/80 backdrop-blur-md transition-all hover:bg-carbon-800/80 hover:border-beacon-400/40 hover:text-beacon-300"
						>
							<ArrowLeft className="h-3.5 w-3.5" />
							Return Base
						</Link>
					</div>
				</header>

				<Instruments
					syslog={<SyslogFeed className="w-full max-w-[340px]" />}
				/>
			</div>
		</main>
	);
}
