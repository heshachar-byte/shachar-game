# CLAUDE.md – הנחיות קבועות לסוכן

## על הפרויקט
משחק **"ארץ עיר"** לשחקן יחיד נגד השעון, עם לוח מובילים משותף.
אפליקציית ווב סטטית ב-Firebase Hosting, עם Firebase Authentication (אנונימי) ו-Cloud Firestore.
הדרישות המלאות נמצאות ב-`PRD.md`. כל שינוי בחוקים או בניקוד צריך להתאים אליו, או לעדכן אותו.

## מבנה
- `public/index.html`: כל המסכים (פתיחה, משחק, תוצאה, לוח מובילים) כ-`<section class="screen">`.
- `public/style.css`: עיצוב RTL ורספונסיבי (נקודת שבירה ב-640px).
- `public/app.js`: ניווט בין מסכים, שעון, ניקוד (`checkAnswer` ו-`scoreGame`) ולוח מובילים.
- `public/words.js`: מאגר המילים (`RAW`), `normalize()` ו-`PLAYABLE_LETTERS`.
- `public/firebase.js`: `firebaseConfig`, כניסה אנונימית, `saveScore`, `getTopScores`.
- `firestore.rules`: כללי האבטחה. `firebase.json` ו-`.firebaserc`: הגדרות הפרויקט (`memory-game-60062`).

## כללי עבודה
- **שפה:** כל הטקסט למשתמש בעברית, `dir="rtl"`. ההערות בקוד בעברית.
- **בלי שלב בנייה ובלי npm באפליקציה:** JavaScript רגיל עם ES modules, ו-Firebase SDK מ-gstatic CDN (גרסה 11.x).
- **אבטחה:**
  - כל שינוי במבנה מסמך ב-Firestore דורש עדכון מקביל של `firestore.rules`.
  - אם הניקוד המקסימלי משתנה (70 + `GAME_SECONDS`), מעדכנים את הגבול העליון ב-`scores` בכללים.
  - לא אוספים מידע אישי (אימייל, שם מלא, טלפון). רק כינוי ו-uid אנונימי.
  - טקסט שמגיע מהמשתמש (כינויים) מוצג רק עם `textContent`, אף פעם לא עם `innerHTML`.
- **`firebaseConfig` אינו סוד** ונשמר בקוד. לא שומרים במאגר מפתחות שירות (service account) או טוקנים.
- **מאגר מילים:** מוסיפים מילים ל-`RAW` ב-`words.js` (מופרדות בפסיקים). אות נכנסת להגרלה רק אם יש לה לפחות `MIN_PER_CATEGORY` מילים בכל קטגוריה.
- **ניהול גרסאות:** commit קטן וברור (באנגלית) לכל שינוי, ו-push ל-`main` ב-GitHub. שום דבר לא נשאר רק מקומית.

## בדיקה לפני commit
- להריץ שרת מקומי (`python3 -m http.server` מתוך `public/`) ולשחק משחק שלם בגודל נייד ובגודל מחשב, בלי שגיאות בקונסול.
- אחרי שינוי ב-`firestore.rules`: להריץ בדיקות באמולטור (`firebase emulators:exec --only firestore`) ולוודא ששמירה תקינה עוברת, וניקוד חריג, התחזות, עדכון ומחיקה נחסמים.

## פרסום
`firebase deploy` מהשורש: מעלה את `public/` ל-Hosting ואת `firestore.rules`.
אפשר להריץ אותו מ-Google Cloud Shell, בלי התקנות מקומיות.
