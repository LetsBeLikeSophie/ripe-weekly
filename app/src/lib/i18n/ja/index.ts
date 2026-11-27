// ja 사전: 화면 묶음별 파일을 합친다
import a from "./a";
import b from "./b";
import c from "./c";
import d from "./d";
import server from "./server";
import core from "./core";
export default { ...core, ...a, ...b, ...c, ...d, ...server } as Record<string, string>;
