/**
 * BALATRO-WEB 온라인 PvP용 Firebase 공개 클라이언트 설정 (GitHub Pages 정적 배포 호환)
 *
 * 무료(Spark) 플랜 프로젝트: balatro-web-pvp (asia-southeast1)
 * 주의:
 * - 웹 API Key는 공개 클라이언트 식별자이며, 실제 보안은 database.rules.json 및 Cloud Functions가 담당합니다.
 * - Cloud Functions 배포(Stage 5+) 전까지는 Blaze(종량제) 플랜 전환이나 과금 설정이 필요하지 않습니다.
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDKdHzqsxVnkbkxaBe4YohfUmX54NUoIfw",
  authDomain: "balatro-web-pvp.firebaseapp.com",
  databaseURL: "https://balatro-web-pvp-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "balatro-web-pvp",
  storageBucket: "balatro-web-pvp.firebasestorage.app",
  messagingSenderId: "230390394092",
  appId: "1:230390394092:web:70eaa62ab108b04c9ec9c9"
};

/**
 * 플레이스홀더가 교체되었는지 확인합니다.
 * 미설정 상태에서는 온라인 기능을 비활성화하고 싱글플레이에 아무 영향을 주지 않습니다.
 */
export function isFirebaseConfigured(cfg = FIREBASE_CONFIG) {
  if (!cfg || typeof cfg !== "object") return false;
  const required = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"];
  return required.every((k) => {
    const v = cfg[k];
    return typeof v === "string" && v.trim().length > 0 && !v.includes("YOUR_");
  });
}
