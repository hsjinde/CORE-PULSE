import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/* 原本用 three.js 只為了畫一個全螢幕 quad + 一支 fragment shader ——
   Scene / Camera / Mesh / ShaderMaterial 全部是空轉,卻讓 Telemetry chunk
   多背了整套 three(建置後 Telemetry chunk 550 kB → 47 kB)。這裡改用原生 WebGL:一個 buffer、
   一個 program,視覺與原本的 shader 逐行相同。 */

/* three 的 ShaderMaterial 會自動補上 attribute 宣告與 uv;原生要自己寫。
   fragment shader 只讀 gl_FragCoord,不需要 uv varying。 */
const VERTEX_SHADER = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

// 磷光示波器:近黑底 + 細格線 + 四條波形軌跡,對應 ChannelLegend 的
// CH·1(ring 10×)/CH·2(ring 20×)/WRP(coswarp)/REF(carrier)。
// 色彩紀律:底盤灰階,只有數據通道發色(beacon 綠、amber 琥珀)。
const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;

/* 軌跡亮度:銳利核心 + 微弱磷光暈 */
float trace(vec2 uv, float y, float sharp) {
  float d = abs(uv.y - y);
  return exp(-d * sharp) + exp(-d * 16.) * .16;
}

void main() {
  /* 置中座標,y 範圍約 [-.5, .5],x 依長寬比延伸 */
  vec2 uv = (gl_FragCoord.xy - u_resolution * .5) / u_resolution.y;
  float t = u_time;

  vec3 color = vec3(.019);                       /* 近黑底盤 */

  /* 示波器分度格線(灰階,克制) */
  vec2 cell = fract(uv * 10. + .5);
  float grid = step(.982, cell.x) + step(.982, cell.y);
  color += vec3(grid * .03);

  vec3 beacon = vec3(.188, .820, .345);          /* #30d158 */
  vec3 amber  = vec3(.984, .749, .141);          /* amber-400 */

  /* CH·1 — ring 10x,主磷光軌跡 */
  float y1 = .16 * sin(uv.x * 10. + t * .9) * sin(uv.x * 3.1 - t * .35);
  color += beacon * trace(uv, y1, 90.) * .50;

  /* CH·2 — ring 20x,次軌跡 */
  float y2 = -.02 + .09 * sin(uv.x * 20. - t * 1.3) * cos(uv.x * 5. + t * .5);
  color += beacon * trace(uv, y2, 110.) * .26;

  /* WRP — coswarp 干涉(琥珀,壓低) */
  float y3 = -.13 + .06 * cos(uv.x * 3. + t * .25)
                  + .03 * cos(uv.x * 11. + t * .25)
                  + .015 * cos(uv.x * 17. + t * .25);
  color += amber * trace(uv, y3, 120.) * .12;

  /* REF — carrier 基準線(灰,幾乎貼平) */
  float y4 = .24 + .015 * sin(uv.x * 2. - t * .2);
  color += vec3(.6) * trace(uv, y4, 140.) * .10;

  gl_FragColor = vec4(color, 1.0);
}
`;

/* 全螢幕畫 fragment shader,DPR 再高也是逐像素成本;1.5 之後肉眼幾乎分不出差別,
   填充量卻是 2× 的 0.56 倍。 */
const MAX_DPR = 1.5;

/* 原本 three.Clock 從 0 起算、但 uniform 初值是 1.0;靜態幀取一個軌跡已經
   展開的時間點,不要停在全部貼平的 t=0。 */
const STATIC_TIME = 4.2;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, src);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		gl.deleteShader(shader);
		return null;
	}
	return shader;
}

export const ShaderComponent = () => {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		/* 不支援 WebGL(或被停用、jsdom)時直接放棄:canvas 底下的容器已經是
		   近黑底(見 return 的 className),頁面其餘 HUD 照常運作。 */
		let gl: WebGLRenderingContext | null = null;
		try {
			gl = canvas.getContext("webgl", {
				antialias: true,
				alpha: true,
				premultipliedAlpha: true,
			});
		} catch {
			gl = null;
		}
		if (!gl) return;

		const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
		const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
		const program = gl.createProgram();
		const buffer = gl.createBuffer();

		const releaseGl = () => {
			if (!gl) return;
			if (buffer) gl.deleteBuffer(buffer);
			if (program) gl.deleteProgram(program);
			if (vs) gl.deleteShader(vs);
			if (fs) gl.deleteShader(fs);
			/* StrictMode 會掛載兩次;不主動 lose,瀏覽器的 context 上限
			   (Chrome 16 個)會被殘留的 context 慢慢吃掉。 */
			gl.getExtension("WEBGL_lose_context")?.loseContext();
		};

		if (!vs || !fs || !program || !buffer) {
			releaseGl();
			canvas.style.display = "none";
			return;
		}

		gl.attachShader(program, vs);
		gl.attachShader(program, fs);
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			releaseGl();
			canvas.style.display = "none";
			return;
		}
		gl.useProgram(program);

		/* 兩個三角形組成的全螢幕 quad(triangle strip,4 個頂點) */
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
			gl.STATIC_DRAW,
		);
		const aPosition = gl.getAttribLocation(program, "position");
		gl.enableVertexAttribArray(aPosition);
		gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

		const uTime = gl.getUniformLocation(program, "u_time");
		const uResolution = gl.getUniformLocation(program, "u_resolution");

		const reduced =
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches;

		let rafId = 0;
		let lost = false;
		let start = 0;
		let elapsed = STATIC_TIME; // reduced 模式固定停在這一格

		const draw = () => {
			if (!gl || lost) return;
			gl.uniform1f(uTime, elapsed);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		};

		const resize = () => {
			if (!gl) return;
			const parent = canvas.parentElement;
			const width = parent?.clientWidth || window.innerWidth;
			const height = parent?.clientHeight || window.innerHeight;
			const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
			const w = Math.max(1, Math.floor(width * dpr));
			const h = Math.max(1, Math.floor(height * dpr));
			if (canvas.width !== w || canvas.height !== h) {
				canvas.width = w;
				canvas.height = h;
			}
			gl.viewport(0, 0, w, h);
			/* 與 three 版相同:解析度用 drawing buffer 的實際像素 */
			gl.uniform2f(uResolution, w, h);
			/* 改 canvas.width 會清空畫布 —— 立刻補一幀,reduced 模式尤其需要,
			   它沒有下一個 rAF 會來補。 */
			draw();
		};

		const loop = (now: number) => {
			if (!start) start = now - elapsed * 1000;
			elapsed = (now - start) / 1000;
			draw();
			rafId = requestAnimationFrame(loop);
		};

		const stop = () => {
			if (rafId) cancelAnimationFrame(rafId);
			rafId = 0;
		};

		const play = () => {
			if (reduced || lost || rafId || document.hidden) return;
			/* 從暫停處接著走,不要因為背景期間的時間差整段跳過去 */
			start = 0;
			rafId = requestAnimationFrame(loop);
		};

		const onVisibility = () => {
			if (document.hidden) stop();
			else play();
		};

		/* GPU 重置 / 驅動回收時 context 會遺失;此時停止繪製並藏起 canvas,
		   露出底下的近黑底,不要留下一張凍結或全白的畫面。 */
		const onContextLost = (e: Event) => {
			e.preventDefault();
			lost = true;
			stop();
			canvas.style.display = "none";
		};

		resize();
		const resizeObserver = new ResizeObserver(resize);
		if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
		window.addEventListener("resize", resize);
		document.addEventListener("visibilitychange", onVisibility);
		canvas.addEventListener("webglcontextlost", onContextLost);

		play();

		return () => {
			stop();
			resizeObserver.disconnect();
			window.removeEventListener("resize", resize);
			document.removeEventListener("visibilitychange", onVisibility);
			canvas.removeEventListener("webglcontextlost", onContextLost);
			releaseGl();
			gl = null;
		};
	}, []);

	return (
		<div
			className={cn("w-full h-full absolute inset-0 overflow-hidden")}
			style={{ background: "#050505" }}
		>
			<canvas
				ref={canvasRef}
				aria-hidden="true"
				className="block h-full w-full"
			/>
		</div>
	);
};
