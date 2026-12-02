// 만들기를 누른 뒤 리포트 설정이 서버에 생기기 전까지(몇 초) 홈 목록에 바로 보여 주려고 잠깐 적어 둔다
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "ripe.pendingCreate";
const MAX_MS = 3 * 60_000; // 이보다 오래된 건 무시

export type Pending = {
  id?: string; // 앱이 미리 정한 리포트 id. 서버에 이 id가 생기면 임시 칸 대신 그걸 보여 준다
  request: string;
  at: number;
  clarify?: { question: string; options: string[]; hints: string[] }; // 질문 하나가 필요해서 멈춘 경우
};

export async function getPending(): Promise<Pending | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Pending;
    if (!p.clarify && Date.now() - p.at > MAX_MS) { await AsyncStorage.removeItem(KEY); return null; }
    return p;
  } catch { return null; }
}
export const setPending = (p: Pending) => AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {});
// 리포트 id를 앱이 먼저 정한다 (서버가 같은 id로 저장 → 임시 칸과 실제 리포트를 id로 맞춘다, 같은 요청을 두 번 보내도 하나만 생긴다)
export function newId(): string {
  const b = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const clearPending = () => AsyncStorage.removeItem(KEY).catch(() => {});
