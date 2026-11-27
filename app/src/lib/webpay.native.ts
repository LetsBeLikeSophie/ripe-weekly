// 앱에서는 웹 결제를 쓰지 않는다 (스토어 정책). 같은 이름만 맞춰 둔다
import { t } from "./i18n";
export type WebSub = { plan: "basic" | "plus" | "pro"; period: "month" | "year"; amount: number; status: "active" | "canceled" | "ended"; current_period_end: string; card_label: string | null };
const no = () => Promise.reject(new Error(t("웹에서만 쓸 수 있어요")));
export const confirmCard = (_a: string, _b: string, _c: string, _d: string): Promise<{ plan: string; sub: WebSub }> => no();
export const getWebSub = (): Promise<WebSub | null> => Promise.resolve(null);
export const cancelWebSub = (): Promise<WebSub> => no();
export const resumeWebSub = (): Promise<WebSub> => no();
