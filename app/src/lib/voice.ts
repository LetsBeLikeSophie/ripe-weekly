// 말로 입력하기: 웹은 브라우저 음성 인식(Chrome·Safari·Edge). 앱(안드로이드·iOS)은 아직 없음 → supported=false
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

function Recognition(): any {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// onText(전체 문장): 말하는 동안 계속 불린다. base 는 말하기 시작할 때 칸에 있던 글
export function useVoice(onText: (text: string) => void, lang = "ko-KR") {
  const [listening, setListening] = useState(false);
  const rec = useRef<any>(null);
  const cb = useRef(onText);
  cb.current = onText;
  const supported = !!Recognition();

  useEffect(() => () => rec.current?.abort?.(), []);

  const start = (base: string) => {
    const R = Recognition();
    if (!R) return false;
    const r = new R();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = true;
    r.onresult = (e: any) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
      cb.current([base.trim(), said.trim()].filter(Boolean).join(" "));
    };
    r.onend = () => { setListening(false); rec.current = null; };
    r.onerror = () => { setListening(false); rec.current = null; };
    rec.current = r;
    r.start();
    setListening(true);
    return true;
  };
  const stop = () => { rec.current?.stop?.(); setListening(false); };
  return { supported, listening, start, stop, toggle: (base: string) => (listening ? stop() : start(base)) };
}
