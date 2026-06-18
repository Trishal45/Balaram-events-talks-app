// BigQuery Release Hub - Client Logic

// State Management
let state = {
    releases: [],
    filteredReleases: [],
    searchQuery: '',
    activeCategory: 'ALL',
    loading: false
};

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refreshBtn'),
    refreshIcon: document.getElementById('refreshIcon'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeIcon: document.getElementById('themeIcon'),
    syncStatus: document.getElementById('syncStatus'),
    statusText: document.querySelector('#syncStatus .status-text'),
    
    statTotal: document.getElementById('statTotal'),
    statLatest: document.getElementById('statLatest'),
    
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    categoryFilters: document.getElementById('categoryFilters'),
    
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    notesList: document.getElementById('notesList'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    
    // Tweet Modal Elements
    tweetModal: document.getElementById('tweetModal'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    cancelTweetBtn: document.getElementById('cancelTweetBtn'),
    publishTweetBtn: document.getElementById('publishTweetBtn'),
    previewBadge: document.getElementById('previewBadge'),
    previewDate: document.getElementById('previewDate'),
    previewSourceText: document.getElementById('previewSourceText'),
    tweetContent: document.getElementById('tweetContent'),
    charCounter: document.getElementById('charCounter'),
    tagHelpers: document.querySelectorAll('.tag-helper'),
    
    // Toast
    toastContainer: document.getElementById('toastContainer')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupEventListeners();
    fetchReleases(false);
});

// Event Listeners Registration
function setupEventListeners() {
    // Refresh Actions
    elements.refreshBtn.addEventListener('click', () => {
        if (!state.loading) {
            fetchReleases(true);
        }
    });

    // Export CSV Actions
    elements.exportCsvBtn.addEventListener('click', () => {
        exportToCsv();
    });

    // Theme Toggle Action
    elements.themeToggleBtn.addEventListener('click', () => {
        toggleTheme();
    });

    // Search Input
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.trim();
        toggleClearSearchBtn();
        applyFilters();
    });

    // Clear Search Action
    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        toggleClearSearchBtn();
        applyFilters();
        elements.searchInput.focus();
    });

    // Category Filter Clicks
    elements.categoryFilters.addEventListener('click', (e) => {
        const tab = e.target.closest('.filter-tab');
        if (!tab) return;

        // Update active tab styling
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // Set state and apply
        state.activeCategory = tab.dataset.type;
        applyFilters();
    });

    // Reset Filters Button (inside Empty State)
    elements.resetFiltersBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        toggleClearSearchBtn();
        
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        document.querySelector('[data-type="ALL"]').classList.add('active');
        state.activeCategory = 'ALL';
        
        applyFilters();
    });

    // Close Modal Button
    elements.closeModalBtn.addEventListener('click', closeTweetModal);
    elements.cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Click outside modal card to close
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            closeTweetModal();
        }
    });

    // Tweet Character Checker
    elements.tweetContent.addEventListener('input', () => {
        updateCharCounter();
    });

    // Hashtag Helpers click listener
    elements.tagHelpers.forEach(tag => {
        tag.addEventListener('click', () => {
            const hashtag = tag.dataset.tag;
            const currentVal = elements.tweetContent.value;
            
            // Check if hashtag already in text
            if (!currentVal.includes(hashtag)) {
                // Insert at current cursor position or append to end
                const cursor = elements.tweetContent.selectionStart;
                const textBefore = currentVal.substring(0, cursor);
                const textAfter = currentVal.substring(elements.tweetContent.selectionEnd);
                
                // Add space if needed
                const spacing = (currentVal.length > 0 && currentVal[cursor - 1] !== ' ') ? ' ' : '';
                
                elements.tweetContent.value = textBefore + spacing + hashtag + textAfter;
                elements.tweetContent.focus();
                
                // Reset cursor position
                const newCursorPos = cursor + spacing.length + hashtag.length;
                elements.tweetContent.setSelectionRange(newCursorPos, newCursorPos);
                
                updateCharCounter();
            }
        });
    });

    // Publish Tweet (Opens Twitter intent)
    elements.publishTweetBtn.addEventListener('click', () => {
        const text = elements.tweetContent.value.trim();
        if (text.length === 0) {
            showToast('Tweet content cannot be empty.', 'error');
            return;
        }
        if (text.length > 280) {
            showToast('Tweet content exceeds the 280 character limit.', 'error');
            return;
        }

        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
        closeTweetModal();
        showToast('Redirected to Twitter to publish your tweet!', 'success');
    });
}

// Fetch Releases from Backend
function fetchReleases(force = false) {
    state.loading = true;
    toggleLoadingUI(true);

    let url = '/api/releases';
    if (force) {
        url += '?refresh=true';
        elements.syncStatus.className = 'sync-status syncing';
        elements.statusText.textContent = 'Syncing...';
    }

    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Server returned status code: ${response.status}`);
            }
            return response.json();
        })
        .then(res => {
            if (res.status === 'success') {
                state.releases = res.data;
                state.filteredReleases = [...res.data];
                
                // Show status
                elements.syncStatus.className = 'sync-status';
                elements.statusText.textContent = 'Synced';
                
                // Toast notification
                if (force) {
                    showToast('Successfully fetched fresh release notes!', 'success');
                }
                
                updateStats();
                updateCategoryBadges();
                applyFilters();
            } else {
                throw new Error(res.message || 'Unknown server error');
            }
        })
        .catch(err => {
            console.error(err);
            elements.syncStatus.className = 'sync-status out-of-sync';
            elements.statusText.textContent = 'Error syncing';
            showToast(`Sync failed: ${err.message}`, 'error');
            
            // If we have cached data locally, show it despite error
            if (state.releases.length > 0) {
                applyFilters();
            } else {
                toggleLoadingUI(false);
                elements.notesList.style.display = 'none';
                elements.emptyState.style.display = 'flex';
            }
        })
        .finally(() => {
            state.loading = false;
            toggleLoadingUI(false);
        });
}

// UI State Toggles for Loading
function toggleLoadingUI(isLoading) {
    if (isLoading) {
        elements.refreshIcon.classList.add('spinning');
        elements.loadingState.style.display = 'flex';
        elements.emptyState.style.display = 'none';
        elements.notesList.style.display = 'none';
    } else {
        elements.refreshIcon.classList.remove('spinning');
        elements.loadingState.style.display = 'none';
    }
}

// Clear Search Input Button toggle visibility
function toggleClearSearchBtn() {
    if (state.searchQuery.length > 0) {
        elements.clearSearchBtn.style.display = 'flex';
    } else {
        elements.clearSearchBtn.style.display = 'none';
    }
}

// Global filter calculations
function applyFilters() {
    let filtered = [...state.releases];

    // Filter by Category
    if (state.activeCategory !== 'ALL') {
        if (state.activeCategory === 'Other') {
            const definedTypes = ['Feature', 'Change', 'Deprecation', 'Announcement', 'Issue'];
            filtered = filtered.filter(item => !definedTypes.includes(item.type));
        } else {
            filtered = filtered.filter(item => item.type === state.activeCategory);
        }
    }

    // Filter by Search query
    if (state.searchQuery.length > 0) {
        const query = state.searchQuery.toLowerCase();
        filtered = filtered.filter(item => {
            return item.text.toLowerCase().includes(query) || 
                   item.type.toLowerCase().includes(query) || 
                   item.date.toLowerCase().includes(query);
        });
    }

    state.filteredReleases = filtered;
    renderReleases();
}

// Generate the beautiful HTML elements for releases
function renderReleases() {
    elements.notesList.innerHTML = '';
    
    if (state.filteredReleases.length === 0) {
        elements.notesList.style.display = 'none';
        elements.emptyState.style.display = 'flex';
        return;
    }

    elements.emptyState.style.display = 'none';
    elements.notesList.style.display = 'grid';

    state.filteredReleases.forEach(item => {
        const card = document.createElement('article');
        card.className = 'note-card glass-panel';
        
        // Category Specific Icon mapping
        let typeIcon = 'fa-circle-info';
        let typeClass = 'tag-general';
        
        switch (item.type) {
            case 'Feature':
                typeIcon = 'fa-wand-magic-sparkles';
                typeClass = 'tag-feature';
                break;
            case 'Change':
                typeIcon = 'fa-rotate';
                typeClass = 'tag-change';
                break;
            case 'Deprecation':
                typeIcon = 'fa-ban';
                typeClass = 'tag-deprecation';
                break;
            case 'Announcement':
                typeIcon = 'fa-bullhorn';
                typeClass = 'tag-announcement';
                break;
            case 'Issue':
                typeIcon = 'fa-triangle-exclamation';
                typeClass = 'tag-issue';
                break;
            default:
                typeIcon = 'fa-feather';
                typeClass = 'tag-general';
        }

        card.innerHTML = `
            <div class="card-header">
                <div class="meta-group">
                    <span class="category-tag ${typeClass}">
                        <i class="fa-solid ${typeIcon}"></i>
                        <span>${item.type}</span>
                    </span>
                    <span class="card-date">
                        <i class="fa-regular fa-calendar-days"></i>
                        <span>${item.date}</span>
                    </span>
                </div>
                
                <div class="card-actions">
                    <button class="copy-action-btn" title="Copy to Clipboard">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button class="share-action-btn" title="Compose Tweet for this update">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                </div>
            </div>
            
            <div class="card-body">
                ${item.html}
            </div>
        `;
        
        // Attach click listener for copy button
        const copyBtn = card.querySelector('.copy-action-btn');
        copyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(item.text).then(() => {
                showToast('Copied to clipboard!', 'success');
            }).catch(err => {
                showToast('Failed to copy text.', 'error');
            });
        });

        // Attach click listener for tweet button
        const shareBtn = card.querySelector('.share-action-btn');
        shareBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openTweetModal(item);
        });

        elements.notesList.appendChild(card);
    });
}

// Update Dashboard Statistics
function updateStats() {
    elements.statTotal.textContent = state.releases.length;
    
    if (state.releases.length > 0) {
        // Assume first element is latest
        elements.statLatest.textContent = state.releases[0].date;
    } else {
        elements.statLatest.textContent = '-';
    }
}

// Calculate and set badge numbers on filter pill tags
function updateCategoryBadges() {
    const counts = {
        ALL: state.releases.length,
        Feature: 0,
        Change: 0,
        Deprecation: 0,
        Announcement: 0,
        Issue: 0,
        Other: 0
    };

    state.releases.forEach(item => {
        if (counts.hasOwnProperty(item.type)) {
            counts[item.type]++;
        } else {
            counts.Other++;
        }
    });

    // Write counts to badges
    document.getElementById('badgeAll').textContent = counts.ALL;
    document.getElementById('badgeFeature').textContent = counts.Feature;
    document.getElementById('badgeChange').textContent = counts.Change;
    document.getElementById('badgeDeprecation').textContent = counts.Deprecation;
    document.getElementById('badgeAnnouncement').textContent = counts.Announcement;
    document.getElementById('badgeIssue').textContent = counts.Issue;
    document.getElementById('badgeOther').textContent = counts.Other;
}

// Toast Notifications
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'fa-circle-info';
    if (type === 'success') icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-xmark';
    
    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <span>${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Trigger transition Reflow
    setTimeout(() => toast.classList.add('active'), 10);
    
    // Remove Toast after delay
    setTimeout(() => {
        toast.classList.remove('active');
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
    }, 4000);
}

// Opens the Tweet Composer Modal with smart auto-truncation text
function openTweetModal(note) {
    // Populate Modal Preview Details
    elements.previewBadge.textContent = note.type;
    elements.previewBadge.className = 'preview-badge';
    
    // Add correct class to preview badge based on type
    let badgeClass = 'tag-general';
    if (note.type === 'Feature') badgeClass = 'tag-feature';
    else if (note.type === 'Change') badgeClass = 'tag-change';
    else if (note.type === 'Deprecation') badgeClass = 'tag-deprecation';
    else if (note.type === 'Announcement') badgeClass = 'tag-announcement';
    else if (note.type === 'Issue') badgeClass = 'tag-issue';
    elements.previewBadge.classList.add(badgeClass);
    
    elements.previewDate.textContent = note.date;
    elements.previewSourceText.textContent = note.text;

    // Compose prefilled draft text safely within X limits
    const maxTweetLen = 280;
    
    // Prefill formula: BigQuery [Type] ([Date]): [Text] #BigQuery #GoogleCloud
    const tags = " #BigQuery #GoogleCloud";
    const header = `BigQuery ${note.type} (${note.date}): `;
    
    // Calc available characters
    const reservedChars = header.length + tags.length;
    const allowedTextLength = maxTweetLen - reservedChars;
    
    let baseText = note.text;
    if (baseText.length > allowedTextLength) {
        // Crop text smoothly at a word boundary if possible
        let truncated = baseText.substring(0, allowedTextLength - 3);
        const lastSpace = truncated.lastIndexOf(' ');
        if (lastSpace > 60) {
            truncated = truncated.substring(0, lastSpace);
        }
        baseText = truncated + "...";
    }

    elements.tweetContent.value = `${header}${baseText}${tags}`;
    elements.tweetModal.classList.add('active');
    updateCharCounter();
    
    // Auto-focus composer at the end of the text
    elements.tweetContent.focus();
    const textLen = elements.tweetContent.value.length;
    elements.tweetContent.setSelectionRange(textLen, textLen);
}

// Closes the Tweet Composer Modal
function closeTweetModal() {
    elements.tweetModal.classList.remove('active');
}

// Updates Character Counter inside Tweet Composer
function updateCharCounter() {
    const textLength = elements.tweetContent.value.length;
    elements.charCounter.textContent = `${textLength} / 280`;
    
    // Visual indicators for limits
    elements.charCounter.className = 'char-count';
    if (textLength > 280) {
        elements.charCounter.classList.add('error');
        elements.publishTweetBtn.disabled = true;
    } else if (textLength > 260) {
        elements.charCounter.classList.add('warning');
        elements.publishTweetBtn.disabled = false;
    } else {
        elements.publishTweetBtn.disabled = false;
    }
}

// Export releases to CSV format
function exportToCsv() {
    if (state.filteredReleases.length === 0) {
        showToast('No releases available to export.', 'error');
        return;
    }
    
    // Header row
    const headers = ['ID', 'Date', 'Type', 'Content'];
    
    // Data rows
    const rows = state.filteredReleases.map(item => {
        // Escape quotes by doubling them
        const escapedText = item.text.replace(/"/g, '""');
        return [
            `"${item.id}"`,
            `"${item.date}"`,
            `"${item.type}"`,
            `"${escapedText}"`
        ];
    });
    
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    
    // Create download link and trigger download
    try {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `bigquery_releases_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('Exported CSV successfully!', 'success');
    } catch (err) {
        console.error(err);
        showToast('Export to CSV failed.', 'error');
    }
}

// Initialise Theme settings on startup
function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        updateThemeIcon(true);
    } else {
        document.body.classList.remove('light-theme');
        updateThemeIcon(false);
    }
}

// Toggle between light and dark theme
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    updateThemeIcon(isLight);
    showToast(`Swapped to ${isLight ? 'Light' : 'Dark'} theme`, 'info');
}

// Update icon on the toggle button
function updateThemeIcon(isLight) {
    if (isLight) {
        elements.themeIcon.className = 'fa-solid fa-moon';
        elements.themeToggleBtn.title = 'Switch to Dark Theme';
    } else {
        elements.themeIcon.className = 'fa-solid fa-sun';
        elements.themeToggleBtn.title = 'Switch to Light Theme';
    }
}
