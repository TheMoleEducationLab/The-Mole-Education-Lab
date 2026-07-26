async function renderBoard(category, targetGridId = 'board-grid', limit = null, isList = false) {
    const grid = document.getElementById(targetGridId);
    if (!grid) return;
    
    const cacheKey = `mole_cache_${category}`;
    let cachedData = localStorage.getItem(cacheKey);
    
    // 구버전 캐시에 대용량 Base64 이미지 데이터가 포함되어 있는지 검사하여 자동 정리
    if (cachedData && (cachedData.includes('data:image') || cachedData.includes('base64'))) {
        console.warn(`Cleaning up heavy legacy cache for: ${category}`);
        localStorage.removeItem(cacheKey);
        cachedData = null;
    }
    
    let initialItems = [];
    
    // 1. SWR: 캐시된 데이터를 먼저 즉시 렌더링 (0ms 지연)
    if (cachedData) {
        try {
            initialItems = JSON.parse(cachedData);
            if (initialItems && initialItems.length > 0) {
                renderItems(initialItems);
            } else {
                grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:#888;">데이터를 불러오는 중입니다...</p>';
            }
        } catch (e) {
            grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:#888;">데이터를 불러오는 중입니다...</p>';
        }
    } else {
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:#888;">데이터를 불러오는 중입니다...</p>';
    }

    // 아이템 렌더링 헬퍼 함수
    function renderItems(itemsToRender) {
        grid.innerHTML = '';
        let items = [...itemsToRender];
        
        // targetGridId가 특정 게시판('board-grid')이 아니라면 서브페이지가 아닌 '메인 화면'으로 간주
        if (targetGridId !== 'board-grid') {
            items = items.filter(item => item.showOnMain !== false);
        }

        if (limit) {
            items = items.slice(0, limit);
        }

        const isLoggedIn = localStorage.getItem('mole_admin_logged_in') === 'true';

        if (items.length === 0) {
            grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;color:#888;">등록된 게시물이 없습니다.</p>';
            return;
        }

        items.forEach(item => {
            const card = document.createElement('a');
            card.href = `detail.html?category=${category}&id=${item.id}`;
            card.style.position = 'relative';
            
            let editBtnHtml = '';
            if (isLoggedIn) {
                editBtnHtml = `<button onclick="editPost(event, '${category}', '${item.id}')" style="position: absolute; top: 10px; right: 10px; z-index: 10; background: rgba(0,0,0,0.7); border: 1px solid rgba(255,255,255,0.5); color: #fff; padding: 5px 10px; border-radius: 8px; cursor: pointer; transition: all 0.3s; pointer-events: auto;">Edit</button>`;
            }

            if (isList) {
                card.className = 'list-card';
                if (isLoggedIn) {
                    editBtnHtml = `<button onclick="editPost(event, '${category}', '${item.id}')" style="margin-left: 15px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); color: #fff; padding: 4px 8px; border-radius: 6px; cursor: pointer; position: relative; top: -2px;">Edit</button>`;
                }
                const tagStr = item.tag ? item.tag : (category === 'articles' ? '아티클' : '강의');
                
                const colors = [
                    ['rgba(155, 77, 202, 0.2)', '#e0a0ff'], // Purple
                    ['rgba(77, 155, 202, 0.2)', '#90d0ff'], // Blue
                    ['rgba(202, 77, 100, 0.2)', '#ff90b0'], // Pink
                    ['rgba(77, 202, 120, 0.2)', '#90ffaa'], // Green
                    ['rgba(202, 160, 77, 0.2)', '#ffdf90']  // Orange
                ];
                let hash = 0;
                for(let i = 0; i < tagStr.length; i++) hash = tagStr.charCodeAt(i) + ((hash << 5) - hash);
                const [bgCol, txtCol] = colors[Math.abs(hash) % colors.length];

                const tagHtml = `<span style="background: ${bgCol}; padding: 4px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 500; color: ${txtCol}; margin-bottom: 8px; display: inline-block;">${tagStr}</span>`;

                card.innerHTML = `
                    <div style="display: flex; flex-direction: column; padding: 24px 0; border-bottom: 1px solid rgba(255,255,255,0.05); width: 100%;">
                        <div>${tagHtml}</div>
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%;">
                            <div style="flex: 1;">
                                <h3 style="font-size: 1.15rem; font-weight: 500; margin-bottom: 8px; display: inline-block;">${item.title}</h3>
                                ${editBtnHtml}
                                <p class="list-desc-text" style="font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 0;">${item.desc}</p>
                            </div>
                        </div>
                    </div>
                `;
            } else {
                card.className = 'album-card';
                card.innerHTML = `
                    ${editBtnHtml}
                    <div class="album-image" style="background: url('${item.img}') center/cover;"></div>
                    <div class="album-info">
                        <span class="album-date">${item.date}</span>
                        <h3 class="album-title">${item.title}</h3>
                        <p class="album-desc">${item.desc}</p>
                    </div>
                `;
            }
            
            grid.appendChild(card);
        });
    }

    // 2. 백그라운드에서 최신 데이터를 가져와 갱신 및 캐싱
    try {
        let freshItems = await getData(category);
        
        // 캐시 저장 시 대용량 본문(content)을 필터링하여 localStorage 용량 초과 방지
        try {
            const itemsToCache = freshItems.map(item => {
                const { content, ...rest } = item;
                return rest;
            });
            localStorage.setItem(cacheKey, JSON.stringify(itemsToCache));
        } catch (storageErr) {
            console.warn("localStorage quota exceeded. Skipping cache save:", storageErr);
        }

        renderItems(freshItems);
    } catch (err) {
        console.error("Background fetch failed:", err);
        // 이미 그려진 캐시가 없을 때만 에러 문구 표시 (오류 세부 내용 노출로 디버깅 용이화)
        if (!cachedData || initialItems.length === 0) {
            grid.innerHTML = `<p style="text-align:center;grid-column:1/-1;color:#ff4757;line-height:1.6;">
                데이터를 불러오는 중 오류가 발생했습니다.<br>
                <span style="font-size:0.85rem;color:#888;">상세 오류: ${err.message || err}</span>
            </p>`;
        }
    }
}

function editPost(event, category, id) {
    event.preventDefault(); // Prevent navigating to detail page
    window.location.href = `editor.html?category=${category}&id=${id}`;
}

document.addEventListener('DOMContentLoaded', async () => {
    // 데이터베이스가 비어있을 경우 기본 데이터 자동으로 생성하도록 복원
    try {
        await initData();
    } catch (e) {
        console.error("Failed to auto-initialize default data:", e);
    }
    
    if (document.getElementById('schedule-grid')) {
        await renderBoard('lectures', 'schedule-grid', 3);
    }
    
    if (document.getElementById('articles-list-grid')) {
        await renderBoard('articles', 'articles-list-grid', 4, true);
    }
    
    if (document.getElementById('archives-grid')) {
        await renderBoard('archives', 'archives-grid', 3);
    }
    
    if (document.getElementById('board-grid')) {
        const path = window.location.pathname || window.location.href || '';
        const isArticles = path.includes('articles');
        const isArchives = path.includes('archives');
        const category = isArticles ? 'articles' : (isArchives ? 'archives' : 'lectures');
        
        await renderBoard(category, 'board-grid');
        setupWriteButton(category);
    }
});

function setupWriteButton(category) {
    const btn = document.querySelector('.btn-admin');
    if (btn) {
        btn.onclick = (e) => {
            e.preventDefault();
            window.location.href = `editor.html?category=${category}`;
        };
    }
}
