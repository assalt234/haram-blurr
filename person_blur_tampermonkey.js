// ==UserScript==
// @name         Haram Blur V12 - No AI Required
// @namespace    http://tampermonkey.net/
// @version      12.0
// @description  Fast blur using smart detection - No AI models needed!
// @author       You
// @match        *://*/*
// @match        http://*/*
// @match        https://*/*
// @include      *
// @run-at       document-end
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function() {
    'use strict';

    let isEnabled = GM_getValue('blurEnabled', true);
    let blurIntensity = GM_getValue('blurIntensity', 30);
    let detectionMode = GM_getValue('detectionMode', 'smart');
    let blurVideos = GM_getValue('blurVideos', true);
    let processedMedia = new WeakSet();

    // Keywords for detection
    const PEOPLE_KEYWORDS = [
        'woman', 'women', 'girl', 'girls', 'female', 'lady', 'ladies',
        'person', 'people', 'human', 'face', 'portrait', 'selfie',
        'model', 'fashion', 'beauty', 'profile', 'avatar', 'user',
        'photo', 'pic', 'image', 'bride', 'actress', 'celebrity'
    ];

    const SUSPICIOUS_DOMAINS = [
        'instagram', 'facebook', 'twitter', 'tiktok', 'snapchat',
        'pinterest', 'tumblr', 'imgur', 'profile', 'avatar', 'user',
        'people', 'person', 'photo', 'pic', 'image'
    ];

    // Add styles
    const style = document.createElement('style');
    style.textContent = `
        .hb-blurred {
            filter: blur(${blurIntensity}px) !important;
            transition: filter 0.3s ease;
            cursor: pointer;
        }
        .hb-blurred:hover {
            filter: blur(${Math.max(5, blurIntensity - 10)}px) !important;
        }
        .hb-blurred.hb-revealed {
            filter: none !important;
        }
        .hb-video-container {
            position: relative;
            display: inline-block;
        }
        .hb-video-blur {
            filter: blur(${blurIntensity}px) !important;
            transition: filter 0.3s ease;
        }
        .hb-video-overlay {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            backdrop-filter: blur(${blurIntensity}px);
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-family: Arial, sans-serif;
            cursor: pointer;
            pointer-events: auto;
        }
        .hb-video-overlay.hb-revealed {
            display: none !important;
        }
        .hb-video-message {
            text-align: center;
            padding: 20px;
            background: rgba(0, 0, 0, 0.9);
            border-radius: 10px;
            max-width: 300px;
        }
        .hb-video-message h4 {
            margin: 0 0 10px 0;
            font-size: 18px;
        }
        .hb-video-message p {
            margin: 5px 0;
            font-size: 14px;
            opacity: 0.8;
        }
        #hb-panel {
            position: fixed;
            right: 0;
            top: 50%;
            transform: translateY(-50%);
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 20px;
            border-radius: 10px 0 0 10px;
            box-shadow: -5px 0 15px rgba(0,0,0,0.3);
            z-index: 2147483647;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
            color: white;
            min-width: 240px;
            transition: transform 0.3s ease;
        }
        #hb-panel.collapsed {
            transform: translateY(-50%) translateX(calc(100% - 40px));
        }
        #hb-panel h3 {
            margin: 0 0 15px 0;
            font-size: 16px;
            border-bottom: 2px solid rgba(255,255,255,0.3);
            padding-bottom: 10px;
        }
        .hb-item {
            margin: 15px 0;
        }
        .hb-item label {
            display: block;
            margin-bottom: 5px;
            font-size: 12px;
            font-weight: bold;
        }
        .hb-btn {
            width: 100%;
            padding: 10px;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-weight: bold;
            font-size: 14px;
            transition: all 0.3s;
        }
        .hb-btn.active {
            background: #4ade80;
            color: #1e293b;
        }
        .hb-btn.inactive {
            background: #ef4444;
            color: white;
        }
        .hb-slider {
            width: 100%;
            height: 6px;
            border-radius: 3px;
            background: rgba(255,255,255,0.3);
            outline: none;
        }
        .hb-slider::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 16px;
            height: 16px;
            border-radius: 50%;
            background: white;
            cursor: pointer;
        }
        .hb-select {
            width: 100%;
            padding: 8px;
            border-radius: 5px;
            border: none;
            background: rgba(255,255,255,0.9);
            font-size: 13px;
            cursor: pointer;
        }
        .hb-status {
            font-size: 11px;
            color: rgba(255,255,255,0.9);
            margin-top: 10px;
            padding: 8px;
            background: rgba(0,0,0,0.2);
            border-radius: 5px;
        }
        .hb-collapse {
            position: absolute;
            left: -30px;
            top: 50%;
            transform: translateY(-50%);
            background: #667eea;
            border: none;
            color: white;
            width: 30px;
            height: 60px;
            border-radius: 5px 0 0 5px;
            cursor: pointer;
            font-size: 18px;
        }
        .hb-refresh {
            width: 100%;
            padding: 8px;
            margin-top: 10px;
            background: rgba(255,255,255,0.2);
            border: 1px solid rgba(255,255,255,0.3);
            color: white;
            border-radius: 5px;
            cursor: pointer;
            font-size: 12px;
        }
        .hb-refresh:hover {
            background: rgba(255,255,255,0.3);
        }
        .hb-info {
            font-size: 10px;
            color: rgba(255,255,255,0.7);
            margin-top: 5px;
            font-style: italic;
        }
        .hb-checkbox {
            display: flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
        }
        .hb-checkbox input {
            cursor: pointer;
            width: 18px;
            height: 18px;
        }
    `;
    document.head.appendChild(style);

    // Create control panel
    const panel = document.createElement('div');
    panel.id = 'hb-panel';
    panel.innerHTML = `
        <button class="hb-collapse">◀</button>
        <h3>🔒 Haram Blur V12</h3>
        
        <div class="hb-item">
            <button class="hb-btn ${isEnabled ? 'active' : 'inactive'}" id="hb-toggle">
                ${isEnabled ? '✓ Enabled' : '✗ Disabled'}
            </button>
        </div>
        
        <div class="hb-item">
            <label class="hb-checkbox">
                <input type="checkbox" id="hb-video-toggle" ${blurVideos ? 'checked' : ''}>
                <span>Also blur videos</span>
            </label>
        </div>
        
        <div class="hb-item">
            <label>Blur Intensity: <span id="hb-value">${blurIntensity}</span>px</label>
            <input type="range" class="hb-slider" id="hb-intensity" min="10" max="50" value="${blurIntensity}">
        </div>
        
        <div class="hb-item">
            <label>Detection Mode:</label>
            <select class="hb-select" id="hb-mode">
                <option value="aggressive" ${detectionMode === 'aggressive' ? 'selected' : ''}>Aggressive - Blur most images</option>
                <option value="smart" ${detectionMode === 'smart' ? 'selected' : ''}>Smart - Context based</option>
                <option value="minimal" ${detectionMode === 'minimal' ? 'selected' : ''}>Minimal - Only obvious</option>
            </select>
            <div class="hb-info">Click blurred items to reveal</div>
        </div>
        
        <div class="hb-item">
            <button class="hb-refresh" id="hb-refresh">🔄 Reprocess Page</button>
        </div>
        
        <div class="hb-status" id="hb-status">✓ Ready! No AI models needed<br>Instant processing</div>
    `;
    
    function addPanel() {
        if (document.body) {
            document.body.appendChild(panel);
            attachPanelListeners();
        } else {
            setTimeout(addPanel, 100);
        }
    }
    addPanel();

    function attachPanelListeners() {
        const toggleBtn = document.getElementById('hb-toggle');
        const videoToggle = document.getElementById('hb-video-toggle');
        const intensitySlider = document.getElementById('hb-intensity');
        const intensityValue = document.getElementById('hb-value');
        const modeSelect = document.getElementById('hb-mode');
        const refreshBtn = document.getElementById('hb-refresh');
        const collapseBtn = document.querySelector('.hb-collapse');

        toggleBtn.addEventListener('click', () => {
            isEnabled = !isEnabled;
            GM_setValue('blurEnabled', isEnabled);
            toggleBtn.className = `hb-btn ${isEnabled ? 'active' : 'inactive'}`;
            toggleBtn.textContent = isEnabled ? '✓ Enabled' : '✗ Disabled';
            
            if (isEnabled) {
                scanAllMedia();
            } else {
                removeAllBlurs();
            }
        });

        videoToggle.addEventListener('change', (e) => {
            blurVideos = e.target.checked;
            GM_setValue('blurVideos', blurVideos);
            if (blurVideos && isEnabled) {
                scanAllVideos();
            } else {
                removeVideoBlurs();
            }
        });

        intensitySlider.addEventListener('input', (e) => {
            blurIntensity = parseInt(e.target.value);
            intensityValue.textContent = blurIntensity;
            updateBlurCSS();
        });

        intensitySlider.addEventListener('change', () => {
            GM_setValue('blurIntensity', blurIntensity);
        });

        modeSelect.addEventListener('change', (e) => {
            detectionMode = e.target.value;
            GM_setValue('detectionMode', detectionMode);
            updateStatus('Reprocessing with new mode...');
            removeAllBlurs();
            setTimeout(scanAllMedia, 100);
        });

        refreshBtn.addEventListener('click', () => {
            removeAllBlurs();
            setTimeout(scanAllMedia, 100);
        });

        collapseBtn.addEventListener('click', () => {
            panel.classList.toggle('collapsed');
            collapseBtn.textContent = panel.classList.contains('collapsed') ? '▶' : '◀';
        });
    }

    function updateBlurCSS() {
        style.textContent = style.textContent.replace(/blur\(\d+px\)/g, `blur(${blurIntensity}px)`);
    }

    function updateStatus(text) {
        const status = document.getElementById('hb-status');
        if (status) status.textContent = text;
    }

    // Smart detection without AI
    function shouldBlurImage(img) {
        const src = (img.src || '').toLowerCase();
        const alt = (img.alt || '').toLowerCase();
        const title = (img.title || '').toLowerCase();
        const className = (img.className || '').toLowerCase();
        const id = (img.id || '').toLowerCase();
        
        // Get parent context
        let parentText = '';
        let parent = img.parentElement;
        for (let i = 0; i < 3 && parent; i++) {
            parentText += ' ' + (parent.className || '') + ' ' + (parent.id || '');
            parent = parent.parentElement;
        }
        parentText = parentText.toLowerCase();

        const allText = src + ' ' + alt + ' ' + title + ' ' + className + ' ' + id + ' ' + parentText;

        // Check image size
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;

        if (detectionMode === 'aggressive') {
            // Blur most images with people context
            if (width > 100 && height > 100) {
                // Check keywords
                if (PEOPLE_KEYWORDS.some(k => allText.includes(k))) return true;
                
                // Check domains
                if (SUSPICIOUS_DOMAINS.some(d => src.includes(d))) return true;
                
                // Profile/avatar images
                if (allText.includes('profile') || allText.includes('avatar') || allText.includes('user')) {
                    return true;
                }
                
                // Check aspect ratio (portrait-like images)
                const ratio = height / width;
                if (ratio > 1.2 && ratio < 2.5 && width > 150) {
                    return true;
                }
            }
        }

        if (detectionMode === 'smart') {
            // Profile/avatar
            if (allText.includes('profile') || allText.includes('avatar')) {
                return true;
            }

            // Woman-related keywords
            const womanKeywords = ['woman', 'women', 'girl', 'girls', 'female', 'lady', 'ladies', 'model', 'fashion', 'beauty'];
            if (womanKeywords.some(k => allText.includes(k)) && width > 150 && height > 150) {
                return true;
            }

            // Social media context
            const socialKeywords = ['instagram', 'facebook', 'twitter', 'tiktok', 'profile', 'post', 'story'];
            if (socialKeywords.some(k => allText.includes(k)) && width > 200 && height > 200) {
                return true;
            }

            // Portrait aspect ratio
            const ratio = height / width;
            if (ratio > 1.3 && ratio < 2.2 && width > 200 && 
                (allText.includes('photo') || allText.includes('pic') || allText.includes('image'))) {
                return true;
            }
        }

        if (detectionMode === 'minimal') {
            // Only explicit mentions
            if (allText.includes('woman') || allText.includes('women') || allText.includes('girl')) {
                return true;
            }
            if ((allText.includes('profile') || allText.includes('avatar')) && width > 100) {
                return true;
            }
        }

        return false;
    }

    function shouldBlurVideo(video) {
        const src = (video.src || '').toLowerCase();
        const className = (video.className || '').toLowerCase();
        const id = (video.id || '').toLowerCase();
        
        let parentText = '';
        let parent = video.parentElement;
        for (let i = 0; i < 3 && parent; i++) {
            parentText += ' ' + (parent.className || '') + ' ' + (parent.id || '');
            parent = parent.parentElement;
        }
        parentText = parentText.toLowerCase();

        const allText = src + ' ' + className + ' ' + id + ' ' + parentText;

        if (detectionMode === 'aggressive') {
            // Blur most videos
            return video.videoWidth > 200 && video.videoHeight > 200;
        }

        if (detectionMode === 'smart') {
            // Social media videos
            const socialKeywords = ['instagram', 'tiktok', 'facebook', 'twitter', 'story', 'reel', 'post'];
            if (socialKeywords.some(k => allText.includes(k))) return true;

            // Profile/people videos
            if (PEOPLE_KEYWORDS.some(k => allText.includes(k))) return true;
        }

        if (detectionMode === 'minimal') {
            // Only explicit
            if (allText.includes('woman') || allText.includes('women') || allText.includes('girl')) {
                return true;
            }
        }

        return false;
    }

    // Process image
    function processImage(img) {
        if (!isEnabled || processedMedia.has(img)) return;

        try {
            if (!img.complete || img.naturalWidth < 50 || img.naturalHeight < 50) return;

            if (shouldBlurImage(img)) {
                img.classList.add('hb-blurred');
                
                // Click to reveal
                img.addEventListener('click', function(e) {
                    if (this.classList.contains('hb-blurred')) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.classList.toggle('hb-revealed');
                    }
                }, { capture: true, once: false });
            }
            
            processedMedia.add(img);
        } catch (error) {
            console.error('Error processing image:', error);
        }
    }

    // Process video
    function processVideo(video) {
        if (!isEnabled || !blurVideos || processedMedia.has(video)) return;

        try {
            if (shouldBlurVideo(video)) {
                const parent = video.parentElement;
                
                // Check if already has overlay
                if (parent && parent.querySelector('.hb-video-overlay')) return;
                
                // Make parent relative
                if (parent && getComputedStyle(parent).position === 'static') {
                    parent.style.position = 'relative';
                }

                // Create overlay
                const overlay = document.createElement('div');
                overlay.className = 'hb-video-overlay';
                overlay.innerHTML = `
                    <div class="hb-video-message">
                        <h4>🔒 Video Blurred</h4>
                        <p>Content detected</p>
                        <p style="margin-top: 15px; font-size: 12px;">Click to reveal</p>
                    </div>
                `;

                // Click to reveal
                overlay.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.classList.toggle('hb-revealed');
                });

                // Insert overlay
                if (parent) {
                    parent.appendChild(overlay);
                } else {
                    video.parentNode.insertBefore(overlay, video.nextSibling);
                }
            }
            
            processedMedia.add(video);
        } catch (error) {
            console.error('Error processing video:', error);
        }
    }

    function scanAllImages() {
        if (!isEnabled) return;

        const images = document.querySelectorAll('img');
        let count = 0;
        
        images.forEach(img => {
            if (!processedMedia.has(img)) {
                if (img.complete) {
                    processImage(img);
                    if (img.classList.contains('hb-blurred')) count++;
                } else {
                    img.addEventListener('load', () => {
                        processImage(img);
                    }, { once: true });
                }
            }
        });

        return count;
    }

    function scanAllVideos() {
        if (!isEnabled || !blurVideos) return;

        const videos = document.querySelectorAll('video');
        let count = 0;
        
        videos.forEach(video => {
            if (!processedMedia.has(video)) {
                processVideo(video);
                if (video.parentElement?.querySelector('.hb-video-overlay')) count++;
            }
        });

        return count;
    }

    function scanAllMedia() {
        const imgCount = scanAllImages();
        const vidCount = scanAllVideos();
        updateStatus(`✓ Processed!\n${imgCount} images + ${vidCount} videos blurred`);
    }

    function removeAllBlurs() {
        document.querySelectorAll('.hb-blurred').forEach(el => {
            el.classList.remove('hb-blurred', 'hb-revealed');
        });
        removeVideoBlurs();
        processedMedia = new WeakSet();
        updateStatus('All blurs removed');
    }

    function removeVideoBlurs() {
        document.querySelectorAll('.hb-video-overlay').forEach(el => el.remove());
    }

    // Watch for new media
    const observer = new MutationObserver((mutations) => {
        if (!isEnabled) return;
        
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                if (node.tagName === 'IMG') {
                    if (node.complete) {
                        processImage(node);
                    } else {
                        node.addEventListener('load', () => processImage(node), { once: true });
                    }
                } else if (node.tagName === 'VIDEO' && blurVideos) {
                    processVideo(node);
                } else if (node.querySelectorAll) {
                    const images = node.querySelectorAll('img');
                    images.forEach(img => {
                        if (img.complete) {
                            processImage(img);
                        } else {
                            img.addEventListener('load', () => processImage(img), { once: true });
                        }
                    });
                    
                    if (blurVideos) {
                        const videos = node.querySelectorAll('video');
                        videos.forEach(video => processVideo(video));
                    }
                }
            }
        }
    });

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    // Initialize
    setTimeout(scanAllMedia, 500);

})();