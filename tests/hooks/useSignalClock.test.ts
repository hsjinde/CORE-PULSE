import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSignalClock } from "../../src/hooks/useSignalClock";

describe("useSignalClock hook", () => {
	beforeEach(() => {
		vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
			return setTimeout(() => cb(Date.now()), 16);
		});
		/* 上面的 rAF stub 回傳的是 setTimeout 的 handle,不是真的 rAF id,
		   所以型別跟著 setTimeout 走(Node 下是 Timeout,瀏覽器下是 number)。 */
		vi.stubGlobal("cancelAnimationFrame", (id: ReturnType<typeof setTimeout>) => {
			clearTimeout(id);
		});
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("should initialize with default sample values", () => {
		const { result } = renderHook(() => useSignalClock());

		expect(result.current.t).toBe(0);
		expect(result.current.fps).toBe(60);
		expect(result.current.phase).toBe(0);
		expect(result.current.freq).toBe(0.5);
		expect(result.current.frames).toBe(0);
	});

	it("should update state on timer tick", async () => {
		const { result } = renderHook(() => useSignalClock());

		// Advance time by 200ms to trigger multiple frames and exceed the 80ms commit limit
		await act(async () => {
			vi.advanceTimersByTime(200);
		});

		// The timer advances, frames count should increase and time t should change
		expect(result.current.frames).toBeGreaterThan(0);
		expect(result.current.t).toBeGreaterThan(0);
		expect(result.current.phase).toBeGreaterThanOrEqual(0);
		expect(result.current.freq).toBeGreaterThanOrEqual(0);
	});

	it("reduced-motion 下不跑 rAF,改成每秒更新一次", async () => {
		/* 前一個測試的 rAF stub 是 setTimeout,卸載前 cancel stub 已被還原,
		   殘留的 timer 會在這裡觸發舊 loop —— 先清掉,只量這個 hook 本身。 */
		vi.clearAllTimers();
		const raf = vi.fn(() => 0);
		vi.stubGlobal("requestAnimationFrame", raf);
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query.includes("prefers-reduced-motion"),
			media: query,
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		const { result } = renderHook(() => useSignalClock());

		await act(async () => {
			vi.advanceTimersByTime(500);
		});
		expect(result.current.t).toBe(0);

		await act(async () => {
			vi.advanceTimersByTime(600);
		});
		expect(result.current.t).toBeGreaterThan(0);
		expect(raf).not.toHaveBeenCalled();
	});
});
