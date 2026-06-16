/**
 * BigQuery Release Insights - Frontend Controller
 * Implements real-time filtering, searching, stats counters, detail drawers,
 * and a custom X (Twitter) post composer with character counter.
 */

// Application State
const state = {
    releases: [],
    filteredReleases: [],
    filters: {
        type: 'all',
        search: '',
        sort: 'newest'
    },
    selectedItem: null,
    activeHashtags: new Set(['#BigQuery', '#GoogleCloud'])
};

// DOM Elements
const elements = {
    btnRefresh: document.getElementById('btn-refresh'),
    syncStatus: document.getElementById('sync-status'),
    valTotal: document.getElementById('val-total'),
    valFeatures: document.getElementById('val-features'),
    valChanges: document.getElementById('val-changes'),
    valIssues: document.getElementById('val-issues'),
    inputSearch: document.getElementById('input-search'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    typePills: document.getElementById('type-pills'),
    selectSort: document.getElementById('select-sort'),
    releasesContainer: document.getElementById('releases-container'),
    emptyState: document.getElementById('empty-state'),
    errorBanner: document.getElementById('error-banner'),
    errorMessage: document.getElementById('error-message'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    
    // Detail Drawer Elements
    drawerOverlay: document.getElementById('drawer-overlay'),
    detailDrawer: document.getElementById('detail-drawer'),
    btnCloseDrawer: document.getElementById('btn-close-drawer'),
    drawerBadge: document.getElementById('drawer-badge'),
    drawerDate: document.getElementById('drawer-date'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerContentHtml: document.getElementById('drawer-content-html'),
    drawerSourceLink: document.getElementById('drawer-source-link'),
    
    // Tweet Composer Elements
    tweetTextarea: document.getElementById('tweet-textarea'),
    hashtagsList: document.getElementById('hashtags-list'),
    charProgress: document.getElementById('char-progress'),
    charCount: document.getElementById('char-count'),
    btnCopyTweet: document.getElementById('btn-copy-tweet'),
    btnPostTweet: document.getElementById('btn-post-tweet'),
    tweetPreviewTitle: document.getElementById('tweet-preview-title')
};

// Progress Ring Configuration
const CIRCUMFERENCE = 2 * Math.PI * 11; // r = 11
if (elements.charProgress) {
    elements.charProgress.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
    elements.charProgress.style.strokeDashoffset = CIRCUMFERENCE;
}

/* ==========================================================================
   Initialization & Event Listeners
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    // Fetch initial releases
    fetchReleases(false);
    
    // Refresh Event
    elements.btnRefresh.addEventListener('click', () => fetchReleases(true));
    
    // Search Events
    elements.inputSearch.addEventListener('input', handleSearchInput);
    elements.btnClearSearch.addEventListener('click', clearSearch);
    
    // Filter Pills
    elements.typePills.addEventListener('click', handlePillFilter);
    
    // Stat Cards (Quick Filter)
    document.querySelectorAll('.stat-card').forEach(card => {
        card.addEventListener('click', handleStatCardClick);
    });
    
    // Sorting Select
    elements.selectSort.addEventListener('change', handleSortChange);
    
    // Reset Filters Button (Empty State)
    elements.btnResetFilters.addEventListener('click', resetAllFilters);
    
    // Drawer Closing Events
    elements.btnCloseDrawer.addEventListener('click', closeDrawer);
    elements.drawerOverlay.addEventListener('click', closeDrawer);
    
    // Escape Key to close drawer
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeDrawer();
    });
    
    // Tweet Composer Events
    elements.tweetTextarea.addEventListener('input', updateTweetCharCount);
    elements.btnCopyTweet.addEventListener('click', copyTweetText);
    elements.btnPostTweet.addEventListener('click', postTweet);
    
    // Hashtag Toggles
    elements.hashtagsList.addEventListener('click', handleHashtagToggle);
});

/* ==========================================================================
   API Operations
   ========================================================================== */
async function fetchReleases(forceRefresh = false) {
    // Show spinner and skeleton loaders
    elements.btnRefresh.classList.add('spinning');
    elements.btnRefresh.disabled = true;
    elements.syncStatus.textContent = 'Syncing...';
    renderSkeletons();
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status === 'success' || data.status === 'warning') {
            state.releases = data.releases;
            
            // Render last updated status
            const syncTime = new Date(data.last_updated * 1000);
            elements.syncStatus.textContent = `Synced: ${syncTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            
            // Show Warning if fallback cache was served
            if (data.status === 'warning') {
                showErrorBanner(data.message || 'Offline mode. Displaying cached version.');
            } else {
                elements.errorBanner.style.display = 'none';
            }
            
            // Update stats
            calculateStats(data.releases);
            
            // Filter and render
            applyFiltersAndRender();
        } else {
            showErrorBanner(data.message || 'Error parsing release notes feed.');
            renderEmptyGrid();
        }
    } catch (error) {
        console.error('Fetch error:', error);
        showErrorBanner('Network error occurred. Please check your connection.');
        renderEmptyGrid();
    } finally {
        elements.btnRefresh.classList.remove('spinning');
        elements.btnRefresh.disabled = false;
    }
}

/* ==========================================================================
   Filtering & Sorting Logic
   ========================================================================== */
function calculateStats(releases) {
    const total = releases.length;
    const features = releases.filter(r => r.type.toLowerCase() === 'feature').length;
    const changes = releases.filter(r => r.type.toLowerCase() === 'change').length;
    
    // Count alerts (Issue + Breaking)
    const issues = releases.filter(r => {
        const t = r.type.toLowerCase();
        return t === 'issue' || t === 'breaking';
    }).length;
    
    // Animate stats counter
    animateCounter(elements.valTotal, total);
    animateCounter(elements.valFeatures, features);
    animateCounter(elements.valChanges, changes);
    animateCounter(elements.valIssues, issues);
}

function animateCounter(element, target) {
    let current = 0;
    const duration = 800; // ms
    const step = Math.max(1, Math.ceil(target / (duration / 16)));
    
    const timer = setInterval(() => {
        current += step;
        if (current >= target) {
            element.textContent = target;
            clearInterval(timer);
        } else {
            element.textContent = current;
        }
    }, 16);
}

function handleSearchInput(e) {
    state.filters.search = e.target.value.trim().toLowerCase();
    elements.btnClearSearch.style.display = state.filters.search ? 'block' : 'none';
    applyFiltersAndRender();
}

function clearSearch() {
    elements.inputSearch.value = '';
    state.filters.search = '';
    elements.btnClearSearch.style.display = 'none';
    applyFiltersAndRender();
}

function handlePillFilter(e) {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    
    // Update active UI classes
    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    
    // Reset stat cards active style
    document.querySelectorAll('.stat-card').forEach(card => card.classList.remove('active'));
    
    // Update filter state
    state.filters.type = pill.dataset.type;
    
    // Reflect active type filter on the stat card if applicable
    if (state.filters.type === 'all') {
        document.getElementById('stat-all').classList.add('active');
    } else if (state.filters.type === 'Feature') {
        document.getElementById('stat-features').classList.add('active');
    } else if (state.filters.type === 'Change') {
        document.getElementById('stat-changes').classList.add('active');
    } else if (state.filters.type === 'Breaking' || state.filters.type === 'Issue') {
        document.getElementById('stat-issues').classList.add('active');
    }
    
    applyFiltersAndRender();
}

function handleStatCardClick(e) {
    const card = e.target.closest('.stat-card');
    if (!card) return;
    
    const filterVal = card.dataset.filter;
    
    // Toggle active state
    const wasActive = card.classList.contains('active');
    document.querySelectorAll('.stat-card').forEach(c => c.classList.remove('active'));
    
    if (wasActive && filterVal !== 'all') {
        // If clicked on active, revert to show all
        document.getElementById('stat-all').classList.add('active');
        state.filters.type = 'all';
        // Sync filter pills
        syncPillsActiveState('all');
    } else {
        card.classList.add('active');
        state.filters.type = filterVal;
        
        // Sync filter pills
        // If it's a compound filter (Breaking,Issue), we default pill selection to 'all' or let pills reflect it
        if (filterVal.includes(',')) {
            syncPillsActiveState('all'); // Show all on pills, but keep stat highlighted
        } else {
            syncPillsActiveState(filterVal);
        }
    }
    
    applyFiltersAndRender();
}

function syncPillsActiveState(typeVal) {
    document.querySelectorAll('.pill').forEach(pill => {
        if (pill.dataset.type === typeVal) {
            pill.classList.add('active');
        } else {
            pill.classList.remove('active');
        }
    });
}

function handleSortChange(e) {
    state.filters.sort = e.target.value;
    applyFiltersAndRender();
}

function resetAllFilters() {
    clearSearch();
    syncPillsActiveState('all');
    document.querySelectorAll('.stat-card').forEach(c => c.classList.remove('active'));
    document.getElementById('stat-all').classList.add('active');
    state.filters.type = 'all';
    state.filters.sort = 'newest';
    elements.selectSort.value = 'newest';
    applyFiltersAndRender();
}

function applyFiltersAndRender() {
    let result = [...state.releases];
    
    // 1. Filter by category
    if (state.filters.type !== 'all') {
        const types = state.filters.type.split(',').map(t => t.toLowerCase());
        result = result.filter(item => types.includes(item.type.toLowerCase()));
    }
    
    // 2. Filter by search query
    if (state.filters.search) {
        const query = state.filters.search;
        result = result.filter(item => {
            return (
                item.text.toLowerCase().includes(query) ||
                item.type.toLowerCase().includes(query) ||
                item.date.toLowerCase().includes(query)
            );
        });
    }
    
    // 3. Sort
    result.sort((a, b) => {
        const dateA = Date.parse(a.updated || a.date);
        const dateB = Date.parse(b.updated || b.date);
        
        if (state.filters.sort === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });
    
    state.filteredReleases = result;
    renderGrid();
}

/* ==========================================================================
   UI Rendering Operations
   ========================================================================== */
function renderSkeletons() {
    elements.releasesContainer.innerHTML = Array(6)
        .fill('<div class="skeleton-card"></div>')
        .join('');
    elements.emptyState.style.display = 'none';
}

function renderEmptyGrid() {
    elements.releasesContainer.innerHTML = '';
    elements.emptyState.style.display = 'block';
}

function showErrorBanner(message) {
    elements.errorMessage.textContent = message;
    elements.errorBanner.style.display = 'flex';
}

function renderGrid() {
    const container = elements.releasesContainer;
    container.innerHTML = '';
    
    if (state.filteredReleases.length === 0) {
        elements.emptyState.style.display = 'block';
        return;
    }
    
    elements.emptyState.style.display = 'none';
    
    // Append release cards with entrance animations
    state.filteredReleases.forEach((item, index) => {
        const card = document.createElement('div');
        const typeClass = `type-${item.type.toLowerCase()}`;
        const badgeClass = `badge-${item.type.toLowerCase()}`;
        
        card.className = `release-card ${typeClass}`;
        card.setAttribute('data-id', item.id);
        
        // Add subtle delay to entrance animation for a premium feel
        card.style.animation = `fadeInUp 0.4s ease forwards`;
        card.style.animationDelay = `${index * 0.03}s`;
        card.style.opacity = 0; // Starts hidden, animated in
        
        card.innerHTML = `
            <div class="card-header-row">
                <span class="badge ${badgeClass}">${item.type}</span>
                <span class="card-date">${item.date}</span>
            </div>
            <div class="card-body">
                <p>${item.text}</p>
            </div>
            <div class="card-footer-row">
                <button class="btn-card-action btn-card-read">
                    <span>Read Details</span>
                    <svg class="icon-sm" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
                <button class="btn-card-action btn-card-tweet" title="Share Update on X (Twitter)">
                    <svg class="icon" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    <span>Tweet</span>
                </button>
            </div>
        `;
        
        // Card clicking triggers detail drawer
        card.addEventListener('click', (e) => {
            const isTweetBtn = e.target.closest('.btn-card-tweet');
            if (isTweetBtn) {
                e.stopPropagation();
                openDrawer(item);
                // Scroll straight to the tweet composer inside the drawer
                setTimeout(() => {
                    const composer = document.querySelector('.tweet-composer-card');
                    if (composer) {
                        composer.scrollIntoView({ behavior: 'smooth', block: 'end' });
                    }
                }, 400);
            } else {
                openDrawer(item);
            }
        });
        
        container.appendChild(card);
    });
}

// Entrance Keyframes styling injected dynamically
const styleSheet = document.createElement("style");
styleSheet.innerText = `
@keyframes fadeInUp {
    from {
        opacity: 0;
        transform: translateY(15px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}
`;
document.head.appendChild(styleSheet);

/* ==========================================================================
   Detail Drawer Control
   ========================================================================== */
function openDrawer(item) {
    state.selectedItem = item;
    
    // Set Drawer Meta Details
    elements.drawerBadge.className = `badge badge-${item.type.toLowerCase()}`;
    elements.drawerBadge.textContent = item.type;
    elements.drawerDate.textContent = item.date;
    elements.drawerTitle.textContent = `${item.type} Release Notes`;
    
    // Set Drawer Content HTML
    elements.drawerContentHtml.innerHTML = item.html;
    elements.drawerSourceLink.href = item.link || '#';
    
    // Set up default Tweet Composer Content
    setupTweetComposer(item);
    
    // Open Drawer & overlay
    elements.drawerOverlay.classList.add('active');
    elements.detailDrawer.classList.add('active');
    document.body.style.overflow = 'hidden'; // Disable page scrolling
}

function closeDrawer() {
    elements.drawerOverlay.classList.remove('active');
    elements.detailDrawer.classList.remove('active');
    document.body.style.overflow = ''; // Restore page scrolling
    state.selectedItem = null;
}

/* ==========================================================================
   Tweet Composer Logic
   ========================================================================== */
function setupTweetComposer(item) {
    // Customize preview card title
    elements.tweetPreviewTitle.textContent = `BigQuery ${item.type} Note - ${item.date}`;
    
    // Format smart default text
    generateTweetContent();
}

function generateTweetContent() {
    const item = state.selectedItem;
    if (!item) return;
    
    // Construct tweet: "Google Cloud BigQuery [Type] ([Date]): [Snippet] \n\n[Hashtags] [URL]"
    const prefix = `Google Cloud BigQuery ${item.type} (${item.date}): `;
    const suffix = `\n\n${item.link}`;
    
    // Gather active hashtags
    const hashtagsStr = Array.from(state.activeHashtags).join(' ') + ' ';
    
    // We need to fit inside 280 characters limit
    // In actual X posting, the URL counts as 23 characters regardless of length.
    // However, in our textarea it displays visually. We'll truncate based on a visual text budget.
    const budget = 280 - prefix.length - hashtagsStr.length - 23 - 5; // 5 characters buffer
    
    const textSnippet = truncateText(item.text, budget);
    const fullTweetText = `${prefix}"${textSnippet}"\n\n${hashtagsStr}${item.link}`;
    
    elements.tweetTextarea.value = fullTweetText;
    updateTweetCharCount();
}

function truncateText(str, maxLength) {
    if (str.length <= maxLength) return str;
    const truncated = str.slice(0, maxLength);
    const lastSpace = truncated.lastIndexOf(' ');
    // Avoid truncating mid-word if possible
    if (lastSpace > maxLength * 0.8) {
        return truncated.slice(0, lastSpace) + '...';
    }
    return truncated + '...';
}

function handleHashtagToggle(e) {
    const pill = e.target.closest('.hashtag-pill');
    if (!pill) return;
    
    const tag = pill.dataset.tag;
    if (state.activeHashtags.has(tag)) {
        state.activeHashtags.delete(tag);
        pill.classList.remove('active');
    } else {
        state.activeHashtags.add(tag);
        pill.classList.add('active');
    }
    
    generateTweetContent();
}

function updateTweetCharCount() {
    const text = elements.tweetTextarea.value;
    
    // X counts any URL as exactly 23 characters. Let's calculate the X-adjusted length.
    // Replace URL patterns with a 23-char placeholder for realistic character counting
    const urlPattern = /https?:\/\/[^\s]+/g;
    let xAdjustedText = text;
    const matches = text.match(urlPattern);
    if (matches) {
        matches.forEach(url => {
            xAdjustedText = xAdjustedText.replace(url, 'a'.repeat(23));
        });
    }
    
    const currentLength = xAdjustedText.length;
    const remaining = 280 - currentLength;
    
    // Update counter text
    elements.charCount.textContent = remaining;
    
    // Update UI styling depending on character counts
    elements.charCount.className = 'char-count';
    if (remaining <= 20 && remaining >= 0) {
        elements.charCount.classList.add('warning');
    } else if (remaining < 0) {
        elements.charCount.classList.add('danger');
    }
    
    // Calculate percentage for progress ring
    const percentage = Math.min(100, (currentLength / 280) * 100);
    const offset = CIRCUMFERENCE - (percentage / 100) * CIRCUMFERENCE;
    
    if (elements.charProgress) {
        elements.charProgress.style.strokeDashoffset = offset;
        
        // Color transition for ring
        if (remaining < 0) {
            elements.charProgress.style.stroke = 'var(--color-breaking)';
        } else if (remaining <= 20) {
            elements.charProgress.style.stroke = 'var(--color-announcement)';
        } else {
            elements.charProgress.style.stroke = 'var(--twitter-blue)';
        }
    }
}

async function copyTweetText() {
    const text = elements.tweetTextarea.value;
    try {
        await navigator.clipboard.writeText(text);
        
        // Show success visual feedback on button
        const originalContent = elements.btnCopyTweet.innerHTML;
        elements.btnCopyTweet.innerHTML = `
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="currentColor"/>
            </svg>
            <span>Copied!</span>
        `;
        elements.btnCopyTweet.style.borderColor = 'var(--color-feature)';
        elements.btnCopyTweet.style.color = 'var(--color-feature)';
        
        setTimeout(() => {
            elements.btnCopyTweet.innerHTML = originalContent;
            elements.btnCopyTweet.style.borderColor = '';
            elements.btnCopyTweet.style.color = '';
        }, 2000);
    } catch (err) {
        console.error('Failed to copy text: ', err);
        alert('Failed to copy to clipboard.');
    }
}

function postTweet() {
    const text = elements.tweetTextarea.value;
    
    // Standard Twitter Web Intent URL
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    
    // Open in a new tab/window
    window.open(tweetUrl, '_blank', 'width=600,height=400');
}
