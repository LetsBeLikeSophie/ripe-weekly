// 카카오·구글 로그인
// 앱: 브라우저 창으로 로그인하고 돌아온 주소의 code 로 세션을 만든다 (PKCE)
// 웹: 페이지가 카카오·구글로 넘어갔다가 /auth 로 돌아온다. 동의 값은 넘어가기 전에 저장해 두고 /auth 에서 마저 처리한다.
// 둘러보기(익명) 중이면 그 계정에 카카오·구글을 붙인다(linkIdentity). 그 카카오·구글이 이미 다른 계정에 붙어 있으면
// (identity_already_exists) 그 계정으로 그냥 로그인하고, 둘러보기 때 만든 리포트는 서버가 옮긴다.
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "./supabase";
import { ensureProfile, mergeAnonymous, saveConsents, signInWith } from "./api";
import { t } from "./i18n";

WebBrowser.maybeCompleteAuthSession();

type Provider = "kakao" | "google";
type Pending = { provider: Provider; improve: boolean };
const PENDING = "ripe.pendingLogin";
const ANON = "ripe.anonToken"; // 옮길 둘러보기 계정의 토큰 (로그인이 끝나면 바로 지운다)
const ALREADY = "identity_already_exists";

// 돌아온 주소에서 오류 코드 읽기 (?query 와 #hash 둘 다)
function errorCode(url: string): string | null {
  try {
    const u = new URL(url);
    const h = new URLSearchParams(u.hash.replace(/^#/, ""));
    return u.searchParams.get("error_code") ?? h.get("error_code") ?? (u.searchParams.get("error") ?? h.get("error") ? "error" : null);
  } catch { return null; }
}

// 지금 세션이 둘러보기 계정이면 그 토큰을 잠깐 저장해 둔다
async function keepAnonToken() {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.is_anonymous) await AsyncStorage.setItem(ANON, data.session.access_token);
}

export async function loginWith(provider: Provider, consents: { improve: boolean }, plain = false): Promise<"ok" | "cancelled" | "redirected"> {
  const redirectTo = Linking.createURL("auth");
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(PENDING, JSON.stringify({ provider, improve: consents.improve } satisfies Pending));
    await signInWith(provider, redirectTo, plain); // 여기서 페이지가 넘어간다
    return "redirected";
  }
  const url = await signInWith(provider, redirectTo, plain);
  if (!url) throw new Error(t("로그인 주소를 받지 못했어요"));
  const res = await WebBrowser.openAuthSessionAsync(url, redirectTo);
  if (res.type !== "success") return "cancelled";
  const err = errorCode(res.url);
  if (err === ALREADY && !plain) {
    await keepAnonToken();
    return loginWith(provider, consents, true);
  }
  const code = new URL(res.url).searchParams.get("code");
  if (!code) throw new Error(t("로그인 응답이 올바르지 않아요"));
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  await finishLogin({ provider, improve: consents.improve });
  return "ok";
}

// 로그인 뒤 공통 처리: 둘러보기 리포트 옮기기 + 프로필 만들기 + 동의 기록
async function finishLogin(p: Pending) {
  const anon = await AsyncStorage.getItem(ANON);
  if (anon) {
    await AsyncStorage.removeItem(ANON);
    await mergeAnonymous(anon).catch((e) => console.warn("merge", e));
  }
  await ensureProfile();
  await saveConsents([
    { kind: "terms", agreed: true }, { kind: "privacy", agreed: true }, { kind: "overseas_transfer", agreed: true },
    { kind: "personalize_from_activity", agreed: p.improve },
    ...(p.provider === "kakao" ? [{ kind: "kakao_message", agreed: true }] : []),
  ]);
}

// 웹: /auth 로 돌아왔을 때. 세션은 supabase-js 가 주소의 code 로 자동으로 만든다.
// "redirected" = 이미 가입된 카카오·구글이라 그 계정으로 다시 로그인하러 페이지가 넘어감
export async function completeWebLogin(): Promise<"ok" | "failed" | "redirected"> {
  const href = typeof window !== "undefined" ? window.location.href : "";
  const err = errorCode(href);
  const raw = await AsyncStorage.getItem(PENDING);
  if (err === ALREADY && raw) {
    const p: Pending = JSON.parse(raw);
    await keepAnonToken();
    await loginWith(p.provider, { improve: p.improve }, true);
    return "redirected";
  }
  if (err) return "failed";
  for (let i = 0; i < 20; i++) {
    const { data } = await supabase.auth.getSession();
    if (data.session && !data.session.user.is_anonymous) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.is_anonymous) return "failed";
  await AsyncStorage.removeItem(PENDING);
  const ids = data.session.user.identities?.map((x) => x.provider) ?? [];
  const p: Pending = raw ? JSON.parse(raw) : { provider: ids.includes("kakao") ? "kakao" : "google", improve: false };
  await finishLogin(p);
  return "ok";
}
