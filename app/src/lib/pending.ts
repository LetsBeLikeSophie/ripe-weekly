// 만들기를 누른 뒤 리포트 설정이 서버에 생기기 전까지(몇 초) 홈 목록에 바로 보여 주려고 잠깐 적어 둔다
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "ripe.pendingCreate";
const MAX_MS = 3 * 60_000; // 이보다 오래된 건 무시

export type Pending = {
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
export const clearPending = () => AsyncStorage.removeItem(KEY).catch(() => {});
