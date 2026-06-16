// State Management
let releaseNotes = [];
let filteredNotes = [];
let searchQuery = '';
let activeFilter = 'all';
let sortOrder = 'desc'; // 'desc' (newest first) or 'asc' (oldest first)
let currentSelectedUpdate = null;

// DOM Elements
const timelineView = document.getElementById('timeline-view');
const stateLoading = document.getElementById('state-loading');
const stateError = document.getElementById('state-error');
const stateEmpty = document.getElementById('state-empty');
const errorMessage = document.getElementById('error-message');

const searchInput = document.getElementById('search-input');
const btnClearSearch = document.getElementById('btn-clear-search');
const filterChips = document.getElementById('filter-chips');
const btnSort = document.getElementById('btn-sort');
const btnRefresh = document.getElementById('btn-refresh');
const btnRetry = document.getElementById('btn-retry');
const btnResetFilters = document.getElementById('btn-reset-filters');
const feedInfoBanner = document.getElementById('feed-info');
const visibleCountEl = document.getElementById('visible-count');
const totalCountEl = document.getElementById('total-count');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetText = document.getElementById('tweet-text');
const charCounter = document.getElementById('char-counter');
const ringProgress = document.getElementById('ring-progress');
const tweetLimitWarning = document.getElementById('tweet-limit-warning');
const tweetPreviewTitle = document.getElementById('tweet-preview-title');
const tweetPreviewUrl = document.getElementById('tweet-preview-url');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelTweet = document.getElementById('btn-cancel-tweet');
const btnShareTweet = document.getElementById('btn-share-tweet');

// Toast Container
const toastContainer = document.getElementById('toast-container');

// Character Count Config
const CHAR_LIMIT = 280;
const RING_CIRCUMFERENCE = 2 * Math.PI * 9; // 56.548

/* --- Core Functions --- */

// Initialize App
window.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
    initComposerRing();
});

// Fetch Release Notes from API
async function fetchReleaseNotes() {
    showState('loading');
    animateRefreshButton(true);
    
    try {
        const response = await fetch('/api/notes');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        
        // Save the raw notes
        releaseNotes = data;
        
        // Apply current filters & sort, then render
        applyFiltersAndRender();
        showToast('Successfully updated release notes', 'success');
    } catch (error) {
        console.error('Error fetching release notes:', error);
        errorMessage.textContent = error.message || 'Check your internet connection or try again later.';
        showState('error');
        showToast('Failed to fetch release notes', 'info');
    } finally {
        animateRefreshButton(false);
    }
}

// Set up UI event listeners
function setupEventListeners() {
    // Refresh button
    btnRefresh.addEventListener('click', fetchReleaseNotes);
    btnRetry.addEventListener('click', fetchReleaseNotes);
    
    // Reset filters empty state button
    btnResetFilters.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        btnClearSearch.style.display = 'none';
        
        // Set chip to 'all'
        document.querySelectorAll('#filter-chips .chip').forEach(c => {
            c.classList.toggle('active', c.dataset.type === 'all');
        });
        activeFilter = 'all';
        
        applyFiltersAndRender();
    });

    // Search Input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        btnClearSearch.style.display = searchQuery ? 'flex' : 'none';
        applyFiltersAndRender();
    });

    // Clear Search Button
    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        btnClearSearch.style.display = 'none';
        searchInput.focus();
        applyFiltersAndRender();
    });

    // Filter Chips
    filterChips.addEventListener('click', (e) => {
        const clickedChip = e.target.closest('.chip');
        if (!clickedChip) return;
        
        // Update active class
        document.querySelectorAll('#filter-chips .chip').forEach(c => c.classList.remove('active'));
        clickedChip.classList.add('active');
        
        activeFilter = clickedChip.dataset.type;
        applyFiltersAndRender();
    });

    // Sort Toggle
    btnSort.addEventListener('click', () => {
        const currentOrder = btnSort.dataset.order;
        const newOrder = currentOrder === 'desc' ? 'asc' : 'desc';
        
        btnSort.dataset.order = newOrder;
        sortOrder = newOrder;
        
        // Update Sort Button UI
        const sortIcon = btnSort.querySelector('i');
        const sortText = btnSort.querySelector('span');
        
        if (newOrder === 'desc') {
            sortIcon.setAttribute('data-lucide', 'arrow-down-narrow-wide');
            sortText.textContent = 'Newest First';
        } else {
            sortIcon.setAttribute('data-lucide', 'arrow-up-narrow-wide');
            sortText.textContent = 'Oldest First';
        }
        
        lucide.createIcons();
        applyFiltersAndRender();
    });

    // Modal Close
    btnCloseModal.addEventListener('click', closeTweetModal);
    btnCancelTweet.addEventListener('click', closeTweetModal);
    
    // Tweet Input Counter
    tweetText.addEventListener('input', updateCharCount);
    
    // Share Tweet Action
    btnShareTweet.addEventListener('click', publishTweet);

    // Close Modal on clicking Overlay
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });
}

// Manage UI View States (Loading, Error, Empty, Content)
function showState(state) {
    stateLoading.style.display = state === 'loading' ? 'flex' : 'none';
    stateError.style.display = state === 'error' ? 'flex' : 'none';
    stateEmpty.style.display = state === 'empty' ? 'flex' : 'none';
    timelineView.style.display = state === 'timeline' ? 'flex' : 'none';
}

// Animate Refresh Button
function animateRefreshButton(isSpinning) {
    const icon = btnRefresh.querySelector('i');
    if (isSpinning) {
        icon.classList.add('spinning');
        btnRefresh.disabled = true;
    } else {
        icon.classList.remove('spinning');
        btnRefresh.disabled = false;
    }
}

/* --- Filtering and Sorting Core --- */
function applyFiltersAndRender() {
    if (!releaseNotes || releaseNotes.length === 0) {
        showState('empty');
        feedInfoBanner.style.display = 'none';
        return;
    }

    filteredNotes = [];
    let totalUpdatesCount = 0;
    let visibleUpdatesCount = 0;

    // Filter notes
    releaseNotes.forEach(entry => {
        const parsedUpdates = [];
        
        entry.updates.forEach(upd => {
            totalUpdatesCount++;
            
            // Check type filter
            const matchesType = activeFilter === 'all' || upd.type.toLowerCase() === activeFilter;
            
            // Check search text query
            const matchesSearch = !searchQuery || 
                upd.type.toLowerCase().includes(searchQuery) || 
                upd.text.toLowerCase().includes(searchQuery) ||
                entry.date.toLowerCase().includes(searchQuery);
                
            if (matchesType && matchesSearch) {
                parsedUpdates.push(upd);
                visibleUpdatesCount++;
            }
        });

        if (parsedUpdates.length > 0) {
            filteredNotes.push({
                ...entry,
                updates: parsedUpdates
            });
        }
    });

    // Sort notes by date
    filteredNotes.sort((a, b) => {
        // Feed dates are ISO format or parseable date string
        const dateA = new Date(a.updated || a.date);
        const dateB = new Date(b.updated || b.date);
        
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

    // Render logic
    if (filteredNotes.length === 0) {
        showState('empty');
        feedInfoBanner.style.display = 'none';
    } else {
        renderTimeline();
        showState('timeline');
        
        // Update Feed Info Banner
        visibleCountEl.textContent = visibleUpdatesCount;
        totalCountEl.textContent = totalUpdatesCount;
        feedInfoBanner.style.display = 'flex';
    }
}

// Escape HTML utility
function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Regex to escape special characters for regex search
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Highlight matching words inside HTML content, preserving tags
function highlightText(htmlContent, query) {
    if (!query) return htmlContent;
    const escapedQuery = escapeRegExp(query);
    
    // Lookahead ensures we only match words outside of HTML tags (not inside <...>)
    const regex = new RegExp(`(${escapedQuery})(?![^<>]*>)`, 'gi');
    return htmlContent.replace(regex, '<span class="highlight">$1</span>');
}

// Render Timeline Content
function renderTimeline() {
    timelineView.innerHTML = '';
    
    filteredNotes.forEach(entry => {
        const groupEl = document.createElement('div');
        groupEl.className = 'timeline-group';
        
        // Date indicator node
        const dateMarker = document.createElement('div');
        dateMarker.className = 'timeline-date-marker';
        dateMarker.innerHTML = '<div class="date-node"></div>';
        groupEl.appendChild(dateMarker);
        
        // Date Header
        const headerEl = document.createElement('div');
        headerEl.className = 'timeline-date-header';
        
        const dateTitle = document.createElement('h2');
        dateTitle.textContent = entry.date;
        headerEl.appendChild(dateTitle);
        
        if (entry.link) {
            const dayLink = document.createElement('a');
            dayLink.href = entry.link;
            dayLink.target = '_blank';
            dayLink.rel = 'noopener noreferrer';
            dayLink.className = 'btn-link-day';
            dayLink.innerHTML = `<span>Feed Link</span> <i data-lucide="external-link" size="12"></i>`;
            headerEl.appendChild(dayLink);
        }
        
        groupEl.appendChild(headerEl);
        
        // Cards List
        const listEl = document.createElement('div');
        listEl.className = 'timeline-cards-list';
        
        entry.updates.forEach(upd => {
            const cardEl = document.createElement('div');
            cardEl.className = 'update-card';
            cardEl.dataset.id = upd.id;
            
            // Badge Type Styling
            const typeLower = upd.type.toLowerCase();
            let badgeClass = 'badge-default';
            if (typeLower === 'feature') badgeClass = 'badge-feature';
            else if (typeLower === 'issue') badgeClass = 'badge-issue';
            else if (typeLower === 'changed') badgeClass = 'badge-changed';
            else if (typeLower === 'deprecated') badgeClass = 'badge-deprecated';
            
            // Highlight content if search query is active
            const finalHtml = highlightText(upd.html, searchQuery);
            const finalType = highlightText(upd.type, searchQuery);
            
            cardEl.innerHTML = `
                <div class="card-header">
                    <span class="badge ${badgeClass}">${finalType}</span>
                </div>
                <div class="card-content">
                    ${finalHtml}
                </div>
                <div class="card-actions">
                    <button class="btn-action btn-copy-link" data-link="${entry.link || ''}">
                        <i data-lucide="link" size="14"></i>
                        <span>Copy Link</span>
                    </button>
                    <button class="btn-action btn-tweet-card">
                        <i data-lucide="twitter" size="14"></i>
                        <span>Tweet Update</span>
                    </button>
                </div>
            `;
            
            // Attach event listeners to card actions
            const copyBtn = cardEl.querySelector('.btn-copy-link');
            copyBtn.addEventListener('click', (e) => {
                const linkUrl = e.currentTarget.dataset.link;
                copyToClipboard(linkUrl || window.location.href);
            });
            
            const tweetBtn = cardEl.querySelector('.btn-tweet-card');
            tweetBtn.addEventListener('click', () => {
                openTweetComposer(entry, upd);
            });
            
            listEl.appendChild(cardEl);
        });
        
        groupEl.appendChild(listEl);
        timelineView.appendChild(groupEl);
    });
    
    // Refresh Icons inside newly injected HTML
    lucide.createIcons();
}

/* --- Clipboard Share --- */
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Link copied to clipboard!', 'success');
    }).catch(err => {
        console.error('Failed to copy link: ', err);
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            showToast('Link copied to clipboard!', 'success');
        } catch (e) {
            showToast('Unable to copy link', 'info');
        }
        document.body.removeChild(textArea);
    });
}

/* --- Twitter Composer Modal Logic --- */

function initComposerRing() {
    ringProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
    ringProgress.style.strokeDashoffset = RING_CIRCUMFERENCE;
}

function openTweetComposer(entry, update) {
    currentSelectedUpdate = { entry, update };
    
    // Format text representation of the update
    // Truncate text content nicely to fit in a tweet along with the link
    const maxTextLen = 160;
    let cleanText = update.text.replace(/\s+/g, ' ').trim();
    if (cleanText.length > maxTextLen) {
        cleanText = cleanText.substring(0, maxTextLen - 3) + '...';
    }
    
    // Create pre-composed tweet:
    // "BigQuery Release Note: [Feature/Issue] - [Truncated text] [Link]"
    const headerPrefix = `BigQuery Update [${update.type}]: `;
    const linkUrl = entry.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';
    
    const initialTweet = `${headerPrefix}"${cleanText}"\n\nRead more: ${linkUrl}`;
    
    tweetText.value = initialTweet;
    
    // Preview Card
    tweetPreviewTitle.textContent = `${entry.date} - BigQuery Release Note`;
    tweetPreviewUrl.textContent = linkUrl.replace('https://', '');
    
    // Show Modal
    tweetModal.classList.add('active');
    document.body.style.overflow = 'hidden'; // Lock background scrolling
    
    updateCharCount();
    tweetText.focus();
}

function closeTweetModal() {
    tweetModal.classList.remove('active');
    document.body.style.overflow = ''; // Restore scrolling
    currentSelectedUpdate = null;
}

function updateCharCount() {
    const textVal = tweetText.value;
    const charCount = textVal.length;
    const charsRemaining = CHAR_LIMIT - charCount;
    
    charCounter.textContent = charsRemaining;
    
    // Calculate progress ring percentage
    const percentage = Math.min(charCount / CHAR_LIMIT, 1);
    const offset = RING_CIRCUMFERENCE - (percentage * RING_CIRCUMFERENCE);
    ringProgress.style.strokeDashoffset = offset;
    
    // Color states for indicator
    if (charsRemaining < 0) {
        ringProgress.style.stroke = 'var(--color-issue)';
        charCounter.style.color = 'var(--color-issue)';
        tweetLimitWarning.style.display = 'flex';
    } else if (charsRemaining <= 20) {
        ringProgress.style.stroke = 'var(--color-changed)';
        charCounter.style.color = 'var(--color-changed)';
        tweetLimitWarning.style.display = 'none';
    } else {
        ringProgress.style.stroke = 'var(--twitter-blue)';
        charCounter.style.color = 'var(--text-secondary)';
        tweetLimitWarning.style.display = 'none';
    }
}

function publishTweet() {
    const textVal = tweetText.value.trim();
    if (!textVal) {
        showToast('Tweet content cannot be empty', 'info');
        return;
    }
    
    // Build Twitter Intent URL
    // https://twitter.com/intent/tweet?text=
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(textVal)}`;
    
    // Open in a new tab
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    
    closeTweetModal();
    showToast('Redirected to Twitter/X to share!', 'success');
}

/* --- Custom Toast Notification Helper --- */
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const iconName = type === 'success' ? 'check-circle' : 'info';
    toast.innerHTML = `
        <i data-lucide="${iconName}"></i>
        <span>${escapeHtml(message)}</span>
    `;
    
    toastContainer.appendChild(toast);
    lucide.createIcons();
    
    // Stagger removal
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px) scale(0.95)';
        setTimeout(() => {
            if (toast.parentNode) {
                toastContainer.removeChild(toast);
            }
        }, 200);
    }, 3500);
}
