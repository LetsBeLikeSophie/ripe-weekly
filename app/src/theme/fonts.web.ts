// 웹용 글꼴: 한자를 뺀 한글·영문·기호만 남긴 woff2 (assets/fonts/web, 첫 로딩 용량 줄이기)
// 다시 만들기: docs/deploy-web.md "웹 글꼴" 참고
export const FONTS = {
  BlackHanSans_400Regular: require("../../assets/fonts/web/BlackHanSans_400Regular.woff2"),
  NanumPenScript_400Regular: require("../../assets/fonts/web/NanumPenScript_400Regular.woff2"),
  GochiHand_400Regular: require("../../assets/fonts/web/GochiHand_400Regular.woff2"),
  NotoSansKR_400Regular: require("../../assets/fonts/web/NotoSansKR_400Regular.woff2"),
  NotoSansKR_500Medium: require("../../assets/fonts/web/NotoSansKR_500Medium.woff2"),
  NotoSansKR_700Bold: require("../../assets/fonts/web/NotoSansKR_700Bold.woff2"),
};
