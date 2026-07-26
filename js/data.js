// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyBk6PKBp6oBHmyUUXGBkNu0mjU0Pa0roMk",
  authDomain: "the-mole-edu-lab.firebaseapp.com",
  projectId: "the-mole-edu-lab",
  storageBucket: "the-mole-edu-lab.firebasestorage.app",
  messagingSenderId: "18724694398",
  appId: "1:18724694398:web:ae7fdd1058fce9bb1ceb2f",
  measurementId: "G-FPCC5VM9L3"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

// Storage 업로드 실패 시 무한 대기를 방지하고 3초 후 즉시 폴백 처리되도록 최대 재시도 시간 설정
if (typeof firebase.storage === 'function') {
    try {
        firebase.storage().setMaxUploadRetryTime(3000);
    } catch (e) {
        console.warn("Storage settings error:", e);
    }
}

const db = firebase.firestore();

// Safari 및 iOS 기기 등에서 Firestore 실시간 스트림 연결 지연/차단 해결을 위한 롱폴링 강제 설정
try {
    db.settings({
        experimentalForceLongPolling: true,
        experimentalAutoDetectLongPolling: false
    });
} catch (e) {
    console.warn("Firestore settings error (possibly already initialized):", e);
}



const defaultData = {
    lectures: [
        { id: 'l1', title: '데이터 기반 의사결정의 기초', date: '2026. 06. 15', desc: '데이터를 읽고 해석하는 법을 학습하며, 실무에 즉시 적용 가능한 간단한 워크숍을 진행합니다.', img: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', content: '데이터 기반 의사결정에 대한 세부 내용입니다.' },
        { id: 'l2', title: 'AI 도구 실전 활용법', date: '2026. 07. 10', desc: '프롬프트 엔지니어링의 기본부터 심화까지 다루며, 업무 자동화의 가능성을 체감하는 시간입니다.', img: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', content: 'AI 도구 실전 활용법 세부 내용입니다.' },
        { id: 'l3', title: '리더십과 인문학 살롱', date: '2026. 08. 20', desc: '고전 문학 속 리더들의 이야기를 통해 우리의 현재를 비추어보고 의견을 나눕니다.', img: 'https://images.unsplash.com/photo-1544928147-79a2dbc1f389?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', content: '리더십과 인문학 살롱 세부 내용입니다.' },
        { id: 'l4', title: '소통하는 조직 문화 만들기', date: '2026. 09. 05 (예정)', desc: '심리적 안전감을 구축하는 팀 커뮤니케이션 방법에 대해 논의합니다.', img: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', content: '소통하는 조직 문화 만들기 세부 내용입니다.' }
    ],
    articles: [
        { id: 'a1', title: '학습 동아리를 시작하며', date: '2026. 05. 20', desc: '두더지 교육 실험실의 탄생 비화와 앞으로 우리가 만들어갈 수평적 지식 생태계에 대한 회고.', img: 'https://images.unsplash.com/photo-1456324504439-367cee3b3c32?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', content: '학습 동아리를 시작하며 세부 내용입니다.' },
        { id: 'a2', title: '동료 피드백의 중요성', date: '2026. 05. 15', desc: '성장을 돕는 건설적인 피드백이란 과연 무엇인지, 실험실 멤버들과의 토론 결과를 요약합니다.', img: 'https://images.unsplash.com/photo-1552664730-d307ca884978?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80', content: '동료 피드백의 중요성 세부 내용입니다.' }
    ]
};

async function initData() {
    try {
        // 이미 초기화 작업(Seeding)이 진행되었는지 별도의 설정 문서를 통해 확인합니다.
        const setupRef = db.collection('system').doc('setup');
        const setupDoc = await setupRef.get();
        
        if (!setupDoc.exists || !setupDoc.data().initialized) {
            const testCheck = await db.collection('lectures').get();
            if (testCheck.empty) {
                console.log("Seeding default data...");
                for (let category in defaultData) {
                    for (let post of defaultData[category]) {
                        const id = post.id;
                        const dataToSave = { ...post, createdAt: firebase.firestore.FieldValue.serverTimestamp() };
                        await db.collection(category).doc(id).set(dataToSave);
                    }
                }
            }
            // 초기화 완료 상태를 기록하여, 이후 모든 데이터를 삭제하더라도 다시 기본 데이터가 자동 생성되지 않도록 방지합니다.
            await setupRef.set({ initialized: true });
        }
    } catch (e) {
        console.error("Firebase init err:", e);
    }
}

async function getData(category) {
    try {
        const snapshot = await db.collection(category).get();
        let items = [];
        snapshot.forEach(doc => {
            items.push({ id: doc.id, ...doc.data() });
        });

        // 각종 포맷("2026. 04. 15", "2026-05-14")이 섞여도 정상적으로 분별 가능한 자바스크립트 정렬 로직 (사파리 호환 완료)
        items.sort((a, b) => {
            const parseDate = (d) => {
                if (!d) return 0;
                // 문자열로 안전하게 변환하여 match/replace 시 TypeError 방지
                const dateStrVal = String(d);
                // 숫자와 마침표/대시/슬래시 조합에서 연/월/일만 추출 (예: "2026. 09. 05 (예정)" -> 2026, 09, 05)
                const match = dateStrVal.match(/(\d{4})[\.\-\/](\d{1,2})[\.\-\/](\d{1,2})/);
                if (match) {
                    // 사파리(iOS/macOS) 브라우저와의 크로스 브라우징을 위해 YYYY/MM/DD 포맷으로 변환
                    const dateStr = `${match[1]}/${match[2].padStart(2, '0')}/${match[3].padStart(2, '0')}`;
                    const time = new Date(dateStr).getTime();
                    return isNaN(time) ? 0 : time;
                }
                // 매칭되지 않을 경우 폴백 처리 (마침표를 슬래시로 변경)
                const cleanStr = dateStrVal.replace(/\./g, '/').replace(/ /g, '');
                const time = new Date(cleanStr).getTime();
                return isNaN(time) ? 0 : time;
            };
            const timeA = parseDate(a.date);
            const timeB = parseDate(b.date);
            
            // 모든 게시판 가장 빠른 날짜(오름차순) 기준 정렬 요청
            return timeA - timeB;
        });

        return items;
    } catch (e) {
        console.error("getData error:", e);
        throw e; // 에러를 호출부로 전파하여 캐시가 빈 배열([])로 덮어써지지 않도록 함
    }
}

async function getPost(category, id) {
    try {
        const docRef = db.collection(category).doc(id);
        const doc = await docRef.get();
        if (doc.exists) {
            return { id: doc.id, ...doc.data() };
        }
        return null;
    } catch (e) {
        console.error("getPost error:", e);
        return null;
    }
}

async function savePost(category, post) {
    try {
        const id = post.id || 'id_' + Date.now().toString();
        const dataToSave = { ...post };
        delete dataToSave.id; // avoid mutating original if needed, but safe to save id field
        
        await db.collection(category).doc(id).set(dataToSave, { merge: true });
        return true;
    } catch (e) {
        console.error("Storage limit exceeded or permission denied", e);
        alert("서버 통신 오류: " + e.message);
        return false;
    }
}

async function deletePost(category, id) {
    try {
        await db.collection(category).doc(id).delete();
        return true;
    } catch (e) {
        return false;
    }
}

// initData(); Call explicitly when app starts instead of globally to prevent uncaught promise warnings

// --------------------------------------------------------
// 방문자 및 조회수 트래킹 기능 (Insights)
// --------------------------------------------------------

async function recordSiteView() {
    // 1회 방문(세션 기준)만 카운트하기 위해 sessionStorage 사용
    if (sessionStorage.getItem('site_visited')) return;
    sessionStorage.setItem('site_visited', 'true');

    const today = new Date();
    // YYYY-MM-DD 형식 포맷팅 (로컬 시간 기준)
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    try {
        const docRef = db.collection('insights').doc(dateStr);
        await docRef.set({
            siteViews: firebase.firestore.FieldValue.increment(1)
        }, { merge: true });
    } catch (e) {
        console.error("recordSiteView error:", e);
    }
}

async function recordPostView(category, postId, postTitle) {
    // 한 포스트에 대해 세션당 1회만 카운트
    const viewedPosts = JSON.parse(sessionStorage.getItem('viewed_posts') || '{}');
    if (viewedPosts[postId]) return;
    
    viewedPosts[postId] = true;
    sessionStorage.setItem('viewed_posts', JSON.stringify(viewedPosts));

    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    try {
        // 1. 일별 통계 저장
        const docRef = db.collection('insights').doc(dateStr);
        const updateData = {};
        updateData[`postViews.${postId}`] = firebase.firestore.FieldValue.increment(1);
        updateData[`postTitles.${postId}`] = postTitle; // 제목도 함께 스냅샷으로 저장
        await docRef.set(updateData, { merge: true });

        // 2. 개별 게시글 문서 자체의 누적 조회수 필드 증가
        if (category) {
            const postRef = db.collection(category).doc(postId);
            await postRef.set({
                views: firebase.firestore.FieldValue.increment(1)
            }, { merge: true });
        }
    } catch (e) {
        console.error("recordPostView error:", e);
    }
}
