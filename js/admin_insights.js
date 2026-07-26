document.addEventListener('DOMContentLoaded', () => {
    // Only load insights if logged in and if elements exist
    const isLoggedIn = localStorage.getItem('mole_admin_logged_in') === 'true';
    if (!isLoggedIn) return;
    
    const ui = {
        btnDaily: document.getElementById('btnDaily'),
        btnWeekly: document.getElementById('btnWeekly'),
        btnMonthly: document.getElementById('btnMonthly'),
        btnYearly: document.getElementById('btnYearly'),
        btnCustom: document.getElementById('btnCustom'),
        btnExcelExport: document.getElementById('btnExcelExport'),
        startDate: document.getElementById('startDate'),
        endDate: document.getElementById('endDate'),
        ctx: document.getElementById('siteViewsChart'),
        topPostsList: document.getElementById('topPostsList'),
        totalViewsText: document.getElementById('totalViewsText'),
        
        // All posts views elements
        btnAllPosts: document.getElementById('btnAllPosts'),
        btnLecturesPosts: document.getElementById('btnLecturesPosts'),
        btnArticlesPosts: document.getElementById('btnArticlesPosts'),
        btnArchivesPosts: document.getElementById('btnArchivesPosts'),
        allPostsViewsList: document.getElementById('allPostsViewsList')
    };

    if (!ui.ctx) return; // Not on admin dashboard

    let chartInstance = null;
    let currentSiteViewsData = []; // Excel export cache for site views
    let currentPostViewsData = [];  // Excel export cache for top posts
    let allPostsData = [];          // Master cumulative post views data

    // Helper: format Date object to YYYY-MM-DD
    function formatDate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    // Set date range and invoke fetch
    function setDateRangeAndFetch(daysAgo) {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - daysAgo);

        ui.startDate.value = formatDate(start);
        ui.endDate.value = formatDate(end);
        
        // Highlight active preset button
        [ui.btnDaily, ui.btnWeekly, ui.btnMonthly, ui.btnYearly, ui.btnCustom].forEach(btn => {
            if (btn) btn.style.opacity = '0.5';
        });
        
        fetchAndRenderInsights(ui.startDate.value, ui.endDate.value);
        loadAllPostsViews(); // Reload cumulative stats
    }

    // Event Listeners for Preset Buttons
    if (ui.btnDaily) {
        ui.btnDaily.addEventListener('click', () => {
            ui.btnDaily.style.opacity = '1';
            setDateRangeAndFetch(0);
        });
    }
    if (ui.btnWeekly) {
        ui.btnWeekly.addEventListener('click', () => {
            ui.btnWeekly.style.opacity = '1';
            setDateRangeAndFetch(6);
        });
    }
    if (ui.btnMonthly) {
        ui.btnMonthly.addEventListener('click', () => {
            ui.btnMonthly.style.opacity = '1';
            setDateRangeAndFetch(29);
        });
    }
    if (ui.btnYearly) {
        ui.btnYearly.addEventListener('click', () => {
            ui.btnYearly.style.opacity = '1';
            setDateRangeAndFetch(364);
        });
    }
    if (ui.btnCustom) {
        ui.btnCustom.addEventListener('click', () => {
            [ui.btnDaily, ui.btnWeekly, ui.btnMonthly, ui.btnYearly].forEach(btn => {
                if (btn) btn.style.opacity = '0.5';
            });
            ui.btnCustom.style.opacity = '1';
            if (ui.startDate.value && ui.endDate.value) {
                fetchAndRenderInsights(ui.startDate.value, ui.endDate.value);
            } else {
                alert('시작일과 종료일을 정확히 선택해주세요.');
            }
        });
    }

    // Cumulative All Posts view filters
    if (ui.btnAllPosts) ui.btnAllPosts.addEventListener('click', () => filterAndRenderAllPosts('all'));
    if (ui.btnLecturesPosts) ui.btnLecturesPosts.addEventListener('click', () => filterAndRenderAllPosts('lectures'));
    if (ui.btnArticlesPosts) ui.btnArticlesPosts.addEventListener('click', () => filterAndRenderAllPosts('articles'));
    if (ui.btnArchivesPosts) ui.btnArchivesPosts.addEventListener('click', () => filterAndRenderAllPosts('archives'));

    // Fetch and aggregate cumulative views for all database articles
    async function loadAllPostsViews() {
        try {
            const categories = ['lectures', 'articles', 'archives'];
            allPostsData = [];
            
            for (const cat of categories) {
                const snap = await db.collection(cat).get();
                snap.forEach(doc => {
                    const data = doc.data();
                    allPostsData.push({
                        category: cat,
                        id: doc.id,
                        title: data.title || '(제목 없음)',
                        views: data.views || 0
                    });
                });
            }
            
            // Sort by views descending
            allPostsData.sort((a, b) => b.views - a.views);
            filterAndRenderAllPosts('all');
        } catch (err) {
            console.error("loadAllPostsViews error:", err);
        }
    }

    function filterAndRenderAllPosts(filterType) {
        const btns = {
            all: ui.btnAllPosts,
            lectures: ui.btnLecturesPosts,
            articles: ui.btnArticlesPosts,
            archives: ui.btnArchivesPosts
        };
        
        Object.entries(btns).forEach(([k, btn]) => {
            if (!btn) return;
            if (k === filterType) {
                btn.style.background = 'var(--text-accent)';
                btn.style.borderColor = 'var(--text-accent)';
                btn.style.color = '#fff';
                btn.style.opacity = '1';
            } else {
                btn.style.background = 'transparent';
                btn.style.borderColor = 'rgba(255,255,255,0.2)';
                btn.style.color = 'var(--text-secondary)';
                btn.style.opacity = '0.7';
            }
        });
        
        const filtered = filterType === 'all' 
            ? allPostsData 
            : allPostsData.filter(p => p.category === filterType);
            
        ui.allPostsViewsList.innerHTML = '';
        if (filtered.length === 0) {
            ui.allPostsViewsList.innerHTML = '<p style="color: var(--text-secondary); font-size: 0.95rem; text-align: center; padding: 20px;">등록된 게시물이 없습니다.</p>';
            return;
        }
        
        filtered.forEach((item, index) => {
            const div = document.createElement('div');
            div.style.display = 'flex';
            div.style.justifyContent = 'space-between';
            div.style.padding = '10px 12px';
            div.style.background = 'rgba(255, 255, 255, 0.04)';
            div.style.borderRadius = '6px';
            div.style.alignItems = 'center';
            
            const left = document.createElement('div');
            left.style.display = 'flex';
            left.style.gap = '10px';
            left.style.alignItems = 'center';
            left.style.overflow = 'hidden';
            
            const catBadge = document.createElement('span');
            catBadge.innerText = item.category.toUpperCase().substring(0, 3);
            catBadge.style.fontSize = '0.7rem';
            catBadge.style.padding = '2px 5px';
            catBadge.style.borderRadius = '3px';
            catBadge.style.fontWeight = 'bold';
            if (item.category === 'lectures') {
                catBadge.style.background = 'rgba(144, 208, 255, 0.15)';
                catBadge.style.color = '#90d0ff';
            } else if (item.category === 'articles') {
                catBadge.style.background = 'rgba(224, 160, 255, 0.15)';
                catBadge.style.color = '#e0a0ff';
            } else {
                catBadge.style.background = 'rgba(255, 144, 176, 0.15)';
                catBadge.style.color = '#ff90b0';
            }
            
            const title = document.createElement('span');
            title.innerText = item.title;
            title.style.color = 'var(--text-primary)';
            title.style.fontSize = '0.95rem';
            title.style.whiteSpace = 'nowrap';
            title.style.overflow = 'hidden';
            title.style.textOverflow = 'ellipsis';
            title.style.maxWidth = '180px';
            
            left.appendChild(catBadge);
            left.appendChild(title);
            
            const count = document.createElement('span');
            count.innerText = `👁️ ${item.views}회`;
            count.style.color = 'var(--text-accent)';
            count.style.fontSize = '0.85rem';
            count.style.fontWeight = '600';
            
            div.appendChild(left);
            div.appendChild(count);
            ui.allPostsViewsList.appendChild(div);
        });
    }

    // Excel Export Listener (Exports Site views, Custom Period views, and Total Cumulative views)
    if (ui.btnExcelExport) {
        ui.btnExcelExport.addEventListener('click', () => {
            if (currentSiteViewsData.length === 0 && currentPostViewsData.length === 0) {
                alert('내보낼 데이터가 없습니다. 먼저 인사이트 데이터를 조회해주세요.');
                return;
            }
            
            try {
                // Create excel workbook
                const wb = XLSX.utils.book_new();
                
                // 1. Add visitor stats sheet
                const wsSite = XLSX.utils.json_to_sheet(currentSiteViewsData);
                XLSX.utils.book_append_sheet(wb, wsSite, "방문자수 통계");
                
                // 2. Add period top post views sheet
                const wsPost = XLSX.utils.json_to_sheet(currentPostViewsData);
                XLSX.utils.book_append_sheet(wb, wsPost, "선택기간 인기게시물");
                
                // 3. Add cumulative all post views sheet
                const excelAllPostsData = allPostsData.map((item, index) => ({
                    "순위": index + 1,
                    "카테고리": item.category,
                    "게시물 ID": item.id,
                    "게시물 제목": item.title,
                    "전체 누적 조회수": item.views
                }));
                const wsAll = XLSX.utils.json_to_sheet(excelAllPostsData);
                XLSX.utils.book_append_sheet(wb, wsAll, "전체 누적 조회수");
                
                // Save and download
                const filename = `insights_report_${ui.startDate.value}_to_${ui.endDate.value}.xlsx`;
                XLSX.writeFile(wb, filename);
            } catch (error) {
                console.error("Excel export error:", error);
                alert("엑셀 저장 중 오류가 발생했습니다: " + error.message);
            }
        });
    }

    // Initial Load - Default to Monthly
    if (ui.btnMonthly) ui.btnMonthly.click();

    // Fetch Insights from Firestore
    async function fetchAndRenderInsights(startStr, endStr) {
        try {
            const snapshot = await db.collection('insights')
                .where(firebase.firestore.FieldPath.documentId(), '>=', startStr)
                .where(firebase.firestore.FieldPath.documentId(), '<=', endStr)
                .get();

            const startD = new Date(startStr);
            const endD = new Date(endStr);
            const diffTime = Math.abs(endD - startD);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            const dates = [];
            let current = new Date(startD);

            // Generate sequence of dates
            while (current <= endD) {
                dates.push(formatDate(current));
                current.setDate(current.getDate() + 1);
            }

            const aggregatedPostViews = {}; // postId -> { views: count, title: name }
            let totalPeriodViews = 0;
            let labels = [];
            let chartViewsArray = [];

            if (diffDays > 31) {
                // Monthly grouping for longer periods
                const monthlyViewsMap = {};
                let monthCursor = new Date(startD);
                while (monthCursor <= endD) {
                    const y = monthCursor.getFullYear();
                    const m = String(monthCursor.getMonth() + 1).padStart(2, '0');
                    monthlyViewsMap[`${y}-${m}`] = 0;
                    monthCursor.setMonth(monthCursor.getMonth() + 1);
                }
                const lastYM = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, '0')}`;
                monthlyViewsMap[lastYM] = monthlyViewsMap[lastYM] || 0;

                snapshot.forEach(doc => {
                    const date = doc.id; // YYYY-MM-DD
                    const data = doc.data();
                    const views = data.siteViews || 0;
                    
                    const ym = date.substring(0, 7); // YYYY-MM
                    if (monthlyViewsMap[ym] !== undefined) {
                        monthlyViewsMap[ym] += views;
                    } else {
                        monthlyViewsMap[ym] = views;
                    }
                    totalPeriodViews += views;

                    // Aggregated Post views calculation
                    const postViews = data.postViews || {};
                    const postTitles = data.postTitles || {};
                    for (const [postId, pViews] of Object.entries(postViews)) {
                        if (!aggregatedPostViews[postId]) {
                            aggregatedPostViews[postId] = {
                                views: 0,
                                title: postTitles[postId] || `(삭제된 게시물) - ${postId}`
                            };
                        }
                        aggregatedPostViews[postId].views += pViews;
                    }
                    for (const [key, value] of Object.entries(data)) {
                        if (key.startsWith('postViews.')) {
                            const postId = key.substring('postViews.'.length);
                            const pViews = value || 0;
                            const postTitle = data[`postTitles.${postId}`] || `(삭제된 게시물) - ${postId}`;
                            if (!aggregatedPostViews[postId]) {
                                aggregatedPostViews[postId] = {
                                    views: 0,
                                    title: postTitle
                                };
                            }
                            aggregatedPostViews[postId].views += pViews;
                        }
                    }
                });

                labels = Object.keys(monthlyViewsMap).sort();
                chartViewsArray = labels.map(ym => monthlyViewsMap[ym]);

                // Set Excel Site views data format
                currentSiteViewsData = labels.map(ym => ({
                    "조회월": ym,
                    "방문자 수": monthlyViewsMap[ym]
                }));

            } else {
                // Short period rendering (Daily)
                const siteViewsMap = {};
                dates.forEach(d => siteViewsMap[d] = 0);

                snapshot.forEach(doc => {
                    const date = doc.id;
                    const data = doc.data();
                    
                    const views = data.siteViews || 0;
                    if (siteViewsMap[date] !== undefined) {
                        siteViewsMap[date] = views;
                    }
                    totalPeriodViews += views;

                    const postViews = data.postViews || {};
                    const postTitles = data.postTitles || {};
                    for (const [postId, pViews] of Object.entries(postViews)) {
                        if (!aggregatedPostViews[postId]) {
                            aggregatedPostViews[postId] = {
                                views: 0,
                                title: postTitles[postId] || `(삭제된 게시물) - ${postId}`
                            };
                        }
                        aggregatedPostViews[postId].views += pViews;
                    }
                    for (const [key, value] of Object.entries(data)) {
                        if (key.startsWith('postViews.')) {
                            const postId = key.substring('postViews.'.length);
                            const pViews = value || 0;
                            const postTitle = data[`postTitles.${postId}`] || `(삭제된 게시물) - ${postId}`;
                            if (!aggregatedPostViews[postId]) {
                                aggregatedPostViews[postId] = {
                                    views: 0,
                                    title: postTitle
                                };
                            }
                            aggregatedPostViews[postId].views += pViews;
                        }
                    }
                });

                labels = dates;
                chartViewsArray = dates.map(d => siteViewsMap[d]);

                // Set Excel Site views data format
                currentSiteViewsData = dates.map(d => ({
                    "조회일자": d,
                    "방문자 수": siteViewsMap[d]
                }));
            }

            // Update Total Text
            ui.totalViewsText.innerText = `총 조회수: ${totalPeriodViews}회`;

            renderChart(labels, chartViewsArray);
            renderTopPosts(aggregatedPostViews);

        } catch (e) {
            console.error('Insights fetch error:', e);
            alert('인사이트 데이터를 불러오는 중 오류가 발생했습니다.');
        }
    }

    function renderChart(labels, data) {
        if (chartInstance) {
            chartInstance.destroy();
        }
        
        ui.ctx.style.display = 'block';

        chartInstance = new Chart(ui.ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: '페이지 방문자 수',
                    data: data,
                    borderColor: '#4bc0c0',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    borderWidth: 2,
                    tension: 0.3,
                    fill: true,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: '#4bc0c0',
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: 'rgba(255, 255, 255, 0.8)' }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: 'rgba(255, 255, 255, 0.6)' },
                        grid: { color: 'rgba(255, 255, 255, 0.1)' }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: { color: 'rgba(255, 255, 255, 0.6)', precision: 0 },
                        grid: { color: 'rgba(255, 255, 255, 0.1)' }
                    }
                }
            }
        });
    }

    function renderTopPosts(aggregatedPostViews) {
        const sorted = Object.values(aggregatedPostViews).sort((a, b) => b.views - a.views);

        // Update Excel Post views data format
        currentPostViewsData = sorted.map((item, index) => ({
            "순위": index + 1,
            "게시물 제목": item.title,
            "조회수": item.views
        }));

        ui.topPostsList.innerHTML = '';
        if (sorted.length === 0) {
            ui.topPostsList.innerHTML = '<p style="color: var(--text-secondary); font-size: 0.95rem;">선택된 기간 동안의 게시물 조회 기록이 없습니다.</p>';
            return;
        }

        sorted.forEach((item, index) => {
            const div = document.createElement('div');
            div.style.display = 'flex';
            div.style.justifyContent = 'space-between';
            div.style.padding = '12px 15px';
            div.style.background = 'rgba(255, 255, 255, 0.05)';
            div.style.borderRadius = '8px';
            div.style.alignItems = 'center';
            
            const leftBlock = document.createElement('div');
            leftBlock.style.display = 'flex';
            leftBlock.style.gap = '15px';
            leftBlock.style.alignItems = 'center';
            leftBlock.style.overflow = 'hidden';

            const rank = document.createElement('span');
            rank.innerText = `${index + 1}`;
            rank.style.fontWeight = 'bold';
            rank.style.color = index < 3 ? 'var(--text-accent)' : 'var(--text-secondary)';
            rank.style.width = '20px';
            
            const titleStr = item.title.startsWith('(삭제된 게시물)') 
                ? `<span style="color: #ff4757;">${item.title}</span>` 
                : item.title;

            const title = document.createElement('span');
            title.innerHTML = titleStr;
            title.style.color = 'var(--text-primary)';
            title.style.fontSize = '1rem';
            title.style.whiteSpace = 'nowrap';
            title.style.overflow = 'hidden';
            title.style.textOverflow = 'ellipsis';
            title.style.maxWidth = '180px';

            leftBlock.appendChild(rank);
            leftBlock.appendChild(title);

            const count = document.createElement('span');
            count.innerText = `${item.views}회`;
            count.style.background = 'rgba(75, 192, 192, 0.15)';
            count.style.color = '#4bc0c0';
            count.style.padding = '4px 8px';
            count.style.borderRadius = '4px';
            count.style.fontSize = '0.85rem';
            count.style.fontWeight = '600';

            div.appendChild(leftBlock);
            div.appendChild(count);
            
            ui.topPostsList.appendChild(div);
        });
    }

});
