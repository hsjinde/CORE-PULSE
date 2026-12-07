import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export interface SignalSample {
	/** Seconds since mount, on the rAF clock. */
	t: number;
	/** Smoothed frames-per-second. */
	fps: number;
	/** A 0..1 sawtooth standing in for the field's interference phase. */
	phase: number;
	/** A slow 0..1 oscillation standing in for dominant-band frequency. */
	freq: number;
	/** Total frames drawn since mount. */
	frames: number;
}

/** reduced-motion 下的讀數節奏:每秒一次,數字仍會走,但不再每 80ms 跳動。 */
const REDUCED_INTERVAL = 1000;

export function useSignalClock(): SignalSample {
	const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [sample, setSample] = useState<SignalSample>({
		t: 0,
		fps: 60,
		phase: 0,
		freq: 0.5,
		frames: 0,
	});

	const raf = useRef(0);
	const start = useRef(0);
	const last = useRef(0);
	const frames = useRef(0);
	const fpsSmooth = useRef(60);
	const lastCommit = useRef(0);

	useEffect(() => {
		/* reduced-motion:不跑 rAF(沒有逐幀成本),改成 1Hz 計時器推進 t。
		   fps 沿用平滑值 —— 這個模式下沒有逐幀可量。 */
		if (reduced) {
			const t0 = performance.now();
			const tick = () => {
				if (document.hidden) return;
				const t = (performance.now() - t0) / 1000;
				setSample({
					t,
					fps: fpsSmooth.current,
					phase: (t / 1.6) % 1,
					freq: 0.5 + 0.5 * Math.sin(t * 0.21),
					frames: frames.current,
				});
			};
			const timer = window.setInterval(tick, REDUCED_INTERVAL);
			return () => window.clearInterval(timer);
		}

		const loop = (now: number) => {
			if (!start.current) {
				start.current = now;
				last.current = now;
				lastCommit.current = now;
			}
			const dt = now - last.current;
			last.current = now;
			frames.current += 1;

			if (dt > 0) {
				const inst = 1000 / dt;
				// Exponential smoothing keeps the FPS readout from jittering.
				fpsSmooth.current = fpsSmooth.current * 0.9 + inst * 0.1;
			}

			// Commit at ~12fps so the printed numerals stay readable.
			if (now - lastCommit.current >= 80) {
				lastCommit.current = now;
				const t = (now - start.current) / 1000;
				setSample({
					t,
					fps: fpsSmooth.current,
					// Phase: a 1.6s sawtooth, matching the shader's slow `u_time * .2`
					// banding cadence closely enough to read as "in sync".
					phase: (t / 1.6) % 1,
					// Frequency: a calm cosine sweep across the band, 0..1.
					freq: 0.5 + 0.5 * Math.sin(t * 0.21),
					frames: frames.current,
				});
			}

			raf.current = requestAnimationFrame(loop);
		};

		/* 從 reduced 切回來時重新起算,不要沿用舊的起點 */
		start.current = 0;
		raf.current = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf.current);
	}, [reduced]);

	return sample;
}
