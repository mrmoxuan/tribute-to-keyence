// JavaScript for KEYENCE x CS Sales Vision Presentation
// Updated: Customized for Wan Zhongju's resume details and overhauled 
// the simulators to be highly educational and industry-focused.

document.addEventListener('DOMContentLoaded', () => {
    // --- Navigation & Mobile Menu ---
    const menuToggle = document.querySelector('.menu-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const mainHeader = document.querySelector('.main-header');
    const navLinks = document.querySelectorAll('.nav-link');

    if (menuToggle && navMenu) {
        menuToggle.addEventListener('click', () => {
            navMenu.classList.toggle('open');
            menuToggle.classList.toggle('active');
            mainHeader.classList.toggle('open-menu');
            
            // Toggle hamburger icon animation
            const bars = menuToggle.querySelectorAll('.bar');
            if (navMenu.classList.contains('open')) {
                bars[0].style.transform = 'rotate(45deg) translate(6px, 6px)';
                bars[1].style.opacity = '0';
                bars[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
            } else {
                bars[0].style.transform = 'none';
                bars[1].style.opacity = '1';
                bars[2].style.transform = 'none';
            }
        });
    }

    // Close menu when clicking navigation links
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            if (navMenu && navMenu.classList.contains('open')) {
                navMenu.classList.remove('open');
                mainHeader.classList.remove('open-menu');
                menuToggle.classList.remove('active');
                const bars = menuToggle.querySelectorAll('.bar');
                bars[0].style.transform = 'none';
                bars[1].style.opacity = '1';
                bars[2].style.transform = 'none';
            }
        });
    });

    // Change nav active state on scroll
    const sections = document.querySelectorAll('section');
    window.addEventListener('scroll', () => {
        let current = '';
        const scrollPosition = window.scrollY + 100;

        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.clientHeight;
            if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    });


    // --- Intersection Observer for Scroll-Reveal Animations ---
    const revealElements = document.querySelectorAll('.scroll-reveal');
    
    if ('IntersectionObserver' in window) {
        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.15,
            rootMargin: '0px 0px -50px 0px'
        });

        revealElements.forEach(el => revealObserver.observe(el));
    } else {
        revealElements.forEach(el => el.classList.add('revealed'));
    }


    // --- KEYENCE Interactive Simulator Engine ---
    const canvas = document.getElementById('sim-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Tab buttons & panels switching
    const simTabBtns = document.querySelectorAll('.sim-tab-btn');
    const simPanels = document.querySelectorAll('.sim-panel');
    const statusText = document.getElementById('sim-status-text');

    let currentMode = 'cvx'; // cvx, lkg, vhx
    let animationFrameId = null;

    // Simulator State variables
    const state = {
        cvx: {
            threshold: 80,
            algorithm: 'outline', // outline, ai
            isScanning: false,
            scanProgress: 0,
            scanResult: null, // 'PASS', 'FAIL'
            defectsFound: []
        },
        lkg: {
            mode: 'dual', // single, dual
            freq: 50, // kHz
            amplitude: 15,
            history: [],
            isMeasuring: true,
            defectInjected: false,
            defectPosition: 0,
            simTime: 0
        },
        vhx: {
            focus: 50,
            renderMode: 'color', // color, 3d
            isStitching: false,
            stitchProgress: 0,
            rotationAngle: 0
        }
    };

    // Initialize Canvas Dimensions
    function resizeCanvas() {
        const container = canvas.parentElement;
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Tab switching event listeners
    simTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const selectedSim = btn.getAttribute('data-sim');
            if (selectedSim === currentMode) return;

            // Update UI tabs
            simTabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Update UI panels
            simPanels.forEach(p => p.classList.remove('active'));
            document.getElementById(`panel-${selectedSim}`).classList.add('active');

            currentMode = selectedSim;
            updateStatusText();

            // Clear previous loops and restart matching simulator loop
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }
            startSimulatorLoop();
        });
    });

    // Control parameters change binding
    // CV-X threshold slider
    const cvxThresholdSlider = document.getElementById('cvx-threshold');
    const valCvxThreshold = document.getElementById('val-cvx-threshold');
    if (cvxThresholdSlider) {
        cvxThresholdSlider.addEventListener('input', (e) => {
            state.cvx.threshold = parseInt(e.target.value);
            valCvxThreshold.textContent = state.cvx.threshold;
            
            // Recalculate results if scan was already completed
            if (!state.cvx.isScanning && state.cvx.scanProgress === 1) {
                evaluateCvxResult();
            }
        });
    }

    // Segmented controls handler
    const segButtons = document.querySelectorAll('.seg-btn');
    segButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const parent = btn.parentElement;
            parent.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const param = btn.getAttribute('data-param');
            const val = btn.getAttribute('data-val');

            if (currentMode === 'cvx' && param === 'mode') {
                state.cvx.algorithm = val;
                if (!state.cvx.isScanning && state.cvx.scanProgress === 1) {
                    evaluateCvxResult();
                } else {
                    statusText.textContent = `算法切换为：${val === 'outline' ? '边缘轮廓定位模型' : '深度学习多维度缺陷分类模型'}`;
                }
            } else if (currentMode === 'lkg' && param === 'mode') {
                state.lkg.mode = val;
                statusText.textContent = `检测模式切换为：${val === 'single' ? '单头反射测距。警告：数据易受表面振动干扰！' : '双头差值对冲测厚。提示：已自动抵消抖动干扰。'}`;
                state.lkg.history = []; // Clear graph
            } else if (currentMode === 'lkg' && param === 'freq') {
                state.lkg.freq = parseInt(val);
                statusText.textContent = `采样频率切换为：${val} kHz。${val === 393 ? '超高速捕获激活，可描绘微米级极细纹理。' : '标准采样频率。'}`;
                state.lkg.history = []; // Clear graph
            } else if (currentMode === 'vhx' && param === 'render') {
                state.vhx.renderMode = val;
                const vhxResText = document.getElementById('vhx-result-text');
                if (vhxResText) {
                    vhxResText.textContent = val === 'color' ? '2D 全焦超清晰' : '3D 拓扑分析';
                }
                statusText.textContent = `图像重构模式切换：${val === 'color' ? '4K超大景深拼合视图' : '3D高程高程深度拓扑重构'}`;
            }
        });
    });

    // LK-G amplitude slider
    const lkgAmpSlider = document.getElementById('lkg-amplitude');
    if (lkgAmpSlider) {
        lkgAmpSlider.addEventListener('input', (e) => {
            state.lkg.amplitude = parseInt(e.target.value);
        });
    }

    // VHX focus slider
    const vhxFocusSlider = document.getElementById('vhx-focus');
    const valVhxFocus = document.getElementById('val-vhx-focus');
    if (vhxFocusSlider) {
        vhxFocusSlider.addEventListener('input', (e) => {
            state.vhx.focus = parseInt(e.target.value);
            valVhxFocus.textContent = state.vhx.focus;
            if (state.vhx.focus !== 50) {
                // If focus slider changes, break the stitched/perfect focus mode
                state.vhx.isStitching = false;
                state.vhx.stitchProgress = 0;
                const vhxResText = document.getElementById('vhx-result-text');
                if (vhxResText) {
                    vhxResText.textContent = `局部对焦 (${state.vhx.focus}%)`;
                }
            }
        });
    }

    // Action button listeners
    const scanLaserLine = document.querySelector('.scan-laser-line');

    // CV-X trigger scan
    const btnScanCvx = document.getElementById('btn-scan-cvx');
    if (btnScanCvx) {
        btnScanCvx.addEventListener('click', () => {
            if (state.cvx.isScanning) return;
            state.cvx.isScanning = true;
            state.cvx.scanProgress = 0;
            state.cvx.defectsFound = [];
            statusText.textContent = 'CV-X检测系统：线阵相机曝光，正在高速捕获图像并计算边缘对比度...';
            
            // Visual laser swipe
            if (scanLaserLine) {
                scanLaserLine.style.display = 'block';
                scanLaserLine.style.top = '0%';
                scanLaserLine.style.transition = 'top 1.5s linear';
                setTimeout(() => {
                    scanLaserLine.style.top = '100%';
                }, 50);
            }
        });
    }

    // LK-G trigger defect injection
    const btnScanLkg = document.getElementById('btn-scan-lkg');
    if (btnScanLkg) {
        btnScanLkg.addEventListener('click', () => {
            state.lkg.defectInjected = true;
            state.lkg.defectPosition = canvas.width; // Start defect at right side
            statusText.textContent = 'LK-G：人为引入极片表面起包缺陷！正在捕获微米级高度差...';
        });
    }

    // VHX trigger 3D stitching
    const btnScanVhx = document.getElementById('btn-scan-vhx');
    if (btnScanVhx) {
        btnScanVhx.addEventListener('click', () => {
            if (state.vhx.isStitching) return;
            state.vhx.isStitching = true;
            state.vhx.stitchProgress = 0;
            statusText.textContent = 'VHX-7000：微调Z轴焦平面进行多聚焦分层扫掠，执行景深拼合算法...';
        });
    }

    function updateStatusText() {
        if (currentMode === 'cvx') {
            statusText.textContent = 'CV-X系统就绪。将检查IC芯片的引脚共面性与桥接缺陷。点击“启动高速线阵扫描”。';
        } else if (currentMode === 'lkg') {
            statusText.textContent = 'LK-G系统就绪。差分对冲测厚模式已激活。点击“模拟引入极片厚度缺陷”观察抖动消除。';
        } else if (currentMode === 'vhx') {
            statusText.textContent = 'VHX显微镜就绪。由于高倍率下景深极窄，图像局部模糊。点击“执行3D超景深实时复原”拼接全清晰视图。';
        }
    }
    updateStatusText();

    // CV-X Inspection Evaluation Logic
    function evaluateCvxResult() {
        const threshold = state.cvx.threshold;
        const verdictVal = document.getElementById('cvx-verdict');
        const algorithm = state.cvx.algorithm;

        // Pin properties simulating a QFP chip
        // Score is how close to the golden template (0-100)
        // Defect list:
        // - Pin 2: Bent pin (Coplanarity deviation). Score: 78
        // - Pin 6: Solder bridge (连锡短路). Score: 45
        // - Pin 1, 3, 4, 5, 7, 8: Perfect. Scores: 93-97
        
        state.cvx.defectsFound = [];
        
        // Define targets
        const targets = [
            { name: '引脚 1 对准', score: 95, id: 1 },
            { name: '引脚 2 弯曲 (共面性不良)', score: 72, id: 2 }, // Bent pin
            { name: '引脚 3 对准', score: 93, id: 3 },
            { name: '引脚 4 对准', score: 96, id: 4 },
            { name: '引脚 5 对准', score: 94, id: 5 },
            { name: '焊脚 6 桥接 (连锡短路)', score: 48, id: 6 }, // Solder bridge
            { name: '引脚 7 对准', score: 97, id: 7 },
            { name: '引脚 8 对准', score: 95, id: 8 }
        ];

        targets.forEach(target => {
            // Rules for detection based on algorithm:
            // 1. Outline mode (边缘定位): 
            //    - Can detect Pin 2 Bent Pin (score 72) easily if threshold > 72.
            //    - But Solder Bridge (Pin 6, score 48) is a silhouette change that might NOT be classified as fail 
            //      unless threshold is set extremely high. Actually, it has bad contrast, so it misses it (marks as PASS 90% outline similarity).
            // 2. AI Mode:
            //    - Can detect both defects reliably because it classifies shapes.
            
            let detectedScore = target.score;
            if (algorithm === 'outline' && target.id === 6) {
                // Solder bridge changes contour but fits template bounding box, so simple outline returns high similarity
                detectedScore = 88; 
            }

            const isPass = detectedScore >= threshold;
            if (!isPass) {
                state.cvx.defectsFound.push({
                    id: target.id,
                    name: target.name,
                    score: detectedScore
                });
            }
        });

        // Overall verdict
        const isPass = state.cvx.defectsFound.length === 0;
        state.cvx.scanResult = isPass ? 'PASS' : 'FAIL';

        if (verdictVal) {
            verdictVal.textContent = state.cvx.scanResult;
            if (isPass) {
                verdictVal.className = 'stat-val text-green';
                
                if (threshold < 50) {
                    statusText.textContent = 'CV-X判定：合格 (PASS)。【技术提示：阈值设得太低了(低于50%)，连桥缺陷已经漏检！】';
                } else {
                    statusText.textContent = 'CV-X判定：合格 (PASS)。图像引脚定位一致性良好。';
                }
            } else {
                verdictVal.className = 'stat-val text-orange';
                
                const defectIds = state.cvx.defectsFound.map(d => `#${d.id}`).join(', ');
                if (threshold > 90) {
                    statusText.textContent = `CV-X判定：不合格 (FAIL)！由于阈值过高(>${threshold}%)，共检出 ${state.cvx.defectsFound.length} 处缺陷（包含正常引脚的误报）。`;
                } else {
                    statusText.textContent = `CV-X判定：不合格 (FAIL)！检测到异常引脚：${defectIds}。`;
                }
            }
        }
    }


    // --- Simulator Loop ---
    function startSimulatorLoop() {
        const loop = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            if (currentMode === 'cvx') {
                drawCvxSimulator();
            } else if (currentMode === 'lkg') {
                drawLkgSimulator();
            } else if (currentMode === 'vhx') {
                drawVhxSimulator();
            }
            
            animationFrameId = requestAnimationFrame(loop);
        };
        animationFrameId = requestAnimationFrame(loop);
    }

    // --- Renderers ---

    // 1. CV-X Vision System Simulator
    function drawCvxSimulator() {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        
        // Draw HUD grid
        ctx.strokeStyle = 'rgba(255, 90, 54, 0.02)';
        ctx.lineWidth = 1;
        const gridSize = 25;
        for (let x = 0; x < canvas.width; x += gridSize) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += gridSize) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
        }

        // Draw IC Board Base (PCB representation)
        const pcbW = 340;
        const pcbH = 220;
        ctx.fillStyle = '#061a10'; // Deep green FR4 PCB
        ctx.strokeStyle = 'rgba(48, 209, 88, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(centerX - pcbW/2, centerY - pcbH/2, pcbW, pcbH, 12);
        ctx.fill();
        ctx.stroke();

        // Draw IC Package Body
        const icW = 200;
        const icH = 90;
        ctx.fillStyle = '#1e1e20'; // Matte black plastic
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(centerX - icW/2, centerY - icH/2, icW, icH, 6);
        ctx.fill();
        ctx.stroke();

        // IC Brand text representation
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.font = 'bold 12px var(--font-heading)';
        ctx.fillText('CV-X INSPECT TARGET', centerX - 65, centerY - 5);
        ctx.font = '8px monospace';
        ctx.fillText('QFP-8PIN-SMD', centerX - 32, centerY + 15);

        // IC Pin coordinates
        const pins = [];
        const numPins = 8;
        const pinSpacing = 22;
        const startPinX = centerX - ((numPins - 1) * pinSpacing) / 2;
        const pinYBase = centerY + icH/2;
        const pinLength = 35;
        const pinWidth = 8;

        for (let i = 0; i < numPins; i++) {
            const px = startPinX + i * pinSpacing;
            pins.push({
                id: i + 1,
                x: px,
                y: pinYBase,
                w: pinWidth,
                h: pinLength
            });
        }

        // Render IC pins (including abnormalities)
        pins.forEach(pin => {
            ctx.fillStyle = '#b0b0b5'; // Tin plated copper
            
            let drawX = pin.x;
            let drawY = pin.y;
            let drawW = pin.w;
            let drawH = pin.h;
            
            if (pin.id === 2) {
                // Pin 2 is bent (bent pin - coplanarity defect)
                // Shift bottom slightly to the left, drawing a deformed shape
                ctx.beginPath();
                ctx.moveTo(pin.x - pin.w/2, pin.y);
                ctx.lineTo(pin.x + pin.w/2, pin.y);
                ctx.lineTo(pin.x + pin.w/2 - 6, pin.y + pin.h);
                ctx.lineTo(pin.x - pin.w/2 - 6, pin.y + pin.h);
                ctx.closePath();
                ctx.fill();
                
                // Draw copper pad underneath (perfectly centered, showing misalignment)
                ctx.fillStyle = 'rgba(180, 110, 30, 0.4)'; // Exposed pad
                ctx.fillRect(pin.x - pin.w/2 - 1, pin.y + 10, pin.w + 2, pin.h - 5);
                return;
            }

            // Standard pin
            ctx.fillRect(pin.x - pin.w/2, pin.y, pin.w, pin.h);
            
            // Copper pad under standard pins (fully covered - correct alignment)
            ctx.fillStyle = '#7a7a7f';
            ctx.fillRect(pin.x - pin.w/2 - 1, pin.y + pin.h - 5, pin.w + 2, 5);

            if (pin.id === 6) {
                // Pin 6 has solder bridging to neighboring space (连锡)
                ctx.fillStyle = '#b0b0b5';
                // Draw solder overflow blob extending to the right
                ctx.beginPath();
                ctx.ellipse(pin.x + 5, pin.y + pin.h - 10, 10, 6, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Scan Line Sweep Calculation
        if (state.cvx.isScanning) {
            state.cvx.scanProgress += 0.015;
            if (state.cvx.scanProgress >= 1) {
                state.cvx.isScanning = false;
                state.cvx.scanProgress = 1;
                evaluateCvxResult(); // Evaluate result once sweep is done
                if (scanLaserLine) scanLaserLine.style.display = 'none';
            }
        }

        // Draw Canvas Red Scan line
        if (state.cvx.isScanning) {
            const scanY = (centerY - pcbH/2) + pcbH * state.cvx.scanProgress;
            
            ctx.strokeStyle = 'rgba(255, 90, 54, 0.7)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(centerX - pcbW/2 - 10, scanY);
            ctx.lineTo(centerX + pcbW/2 + 10, scanY);
            ctx.stroke();

            // Screen glow behind line
            ctx.fillStyle = 'rgba(255, 90, 54, 0.05)';
            ctx.fillRect(centerX - pcbW/2, centerY - pcbH/2, pcbW, scanY - (centerY - pcbH/2));
        }

        // Bounding Boxes / HUD display
        if (state.cvx.scanProgress > 0) {
            const threshold = state.cvx.threshold;
            const algorithm = state.cvx.algorithm;

            pins.forEach(pin => {
                // Show evaluation bounding boxes after sweep passes them
                // Pins Y base is centerY, so sweep passes them around progress = 0.5 - 0.7
                if (state.cvx.scanProgress >= 0.6) {
                    let score = 95; // default pass score
                    if (pin.id === 2) score = 72; // Bent pin
                    if (pin.id === 6) {
                        score = algorithm === 'outline' ? 88 : 48; // Solder bridge hidden in outline contour template
                    }

                    // Higher threshold makes marginal scores fail
                    const isPass = score >= threshold;
                    
                    // Box styling
                    ctx.strokeStyle = isPass ? '#30d158' : '#ff453a';
                    ctx.lineWidth = 1.5;
                    ctx.fillStyle = isPass ? 'rgba(48, 209, 88, 0.04)' : 'rgba(255, 69, 58, 0.04)';
                    
                    // Draw box around solder pad & pin tip
                    ctx.beginPath();
                    ctx.roundRect(pin.x - 12, pin.y + 10, 24, pin.h, 4);
                    ctx.fill();
                    ctx.stroke();

                    // Text labels
                    ctx.fillStyle = isPass ? '#30d158' : '#ff453a';
                    ctx.font = 'bold 8px monospace';
                    ctx.fillText(`${score}%`, pin.x - 10, pin.y + pin.h + 22);
                    ctx.font = '6px monospace';
                    ctx.fillText(isPass ? 'OK' : 'FAIL', pin.x - 8, pin.y + pin.h + 30);
                }
            });
        }
    }

    // 2. LK-G Laser Displacement Simulator
    function drawLkgSimulator() {
        const centerY = canvas.height / 2;
        state.lkg.simTime += 0.06;

        const isDual = state.lkg.mode === 'dual';
        const samplingFreq = state.lkg.freq;
        const amplitude = state.lkg.amplitude; // Defect size

        // Speeds for movement simulation
        const conveyorSpeed = 5;

        // Draw Conveyor belt and Battery Plate
        const plateY = centerY + 80;
        
        // Draw bottom backing roller (essential for thickness measurement calibration)
        ctx.fillStyle = '#2c2c2e';
        ctx.beginPath();
        ctx.arc(canvas.width / 2, plateY + 40, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.stroke();

        // Conveyor bounce (Vibration noise on sheet)
        // High-frequency flutter of battery electrode sheet
        const vibration = Math.sin(state.lkg.simTime * 3.5) * 16; 

        // Draw battery electrode plate (golden-brown copper coated foil)
        ctx.fillStyle = '#b58900'; // Battery coating color
        ctx.strokeStyle = '#cb4b16';
        ctx.lineWidth = 1;
        
        ctx.beginPath();
        // The strip has vibration added to its vertical position
        const currentPlateY = plateY + vibration;
        ctx.fillRect(0, currentPlateY - 6, canvas.width, 12);
        ctx.stroke();

        // Laser Sensor Heads (Top and Bottom dual setup)
        const laserX = canvas.width / 2;
        const headTopY = centerY - 140;
        const headBottomY = centerY + 130;

        // Draw top sensor head
        ctx.fillStyle = '#1c1c1e';
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(laserX - 20, headTopY, 40, 50, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.fillRect(laserX - 8, headTopY + 50, 16, 4); // lens

        // Draw bottom sensor head (if dual mode is active, otherwise draw it greyed out/inactive)
        ctx.fillStyle = isDual ? '#1c1c1e' : '#101012';
        ctx.strokeStyle = isDual ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.04)';
        ctx.beginPath();
        ctx.roundRect(laserX - 20, headBottomY, 40, -50, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.fillRect(laserX - 8, headBottomY - 54, 16, 4);

        // Slide defect
        let topDefectOffset = 0;
        let bottomDefectOffset = 0; // Double-sided swelling
        
        if (state.lkg.defectInjected) {
            state.lkg.defectPosition -= conveyorSpeed;
            
            // Check intersection with laser line (at center laserX)
            const dx = Math.abs(state.lkg.defectPosition - laserX);
            if (dx < 35) {
                const ratio = (35 - dx) / 35; // 0 to 1
                // Thickening defect increases actual electrode thickness by amplitude value
                topDefectOffset = -amplitude * ratio * 0.8;
                bottomDefectOffset = amplitude * ratio * 0.8; // swell on both sides
            }

            if (state.lkg.defectPosition < -50) {
                state.lkg.defectInjected = false;
                statusText.textContent = 'LK-G：缺陷块已离开检测区域。系统持续监测极片厚度中。';
            }
        }

        // Draw physical defect bump on moving sheet
        if (state.lkg.defectInjected) {
            ctx.fillStyle = '#cb4b16'; // orange defect
            ctx.beginPath();
            const defX = state.lkg.defectPosition;
            // Draw swells
            ctx.ellipse(defX, currentPlateY - 6, 25, Math.abs(topDefectOffset), 0, 0, Math.PI, true);
            ctx.ellipse(defX, currentPlateY + 6, 25, Math.abs(bottomDefectOffset), 0, 0, Math.PI, false);
            ctx.fill();
        }

        // Calculate laser readings
        // Top distance: from Top Head to Sheet top surface (plateY + vibration + topDefectOffset)
        const topLaserHitY = currentPlateY - 6 + topDefectOffset;
        const topReading = topLaserHitY - (headTopY + 54); // distance A

        // Bottom distance: from Sheet bottom surface to Bottom Head
        const bottomLaserHitY = currentPlateY + 6 + bottomDefectOffset;
        const bottomReading = (headBottomY - 54) - bottomLaserHitY; // distance B

        // Draw top laser beam
        ctx.strokeStyle = '#ff453a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(laserX, headTopY + 54);
        ctx.lineTo(laserX, topLaserHitY);
        ctx.stroke();
        // Top laser spot
        ctx.fillStyle = '#ff453a';
        ctx.beginPath(); ctx.arc(laserX, topLaserHitY, 3, 0, Math.PI*2); ctx.fill();

        // Draw bottom laser beam (if dual mode active)
        if (isDual) {
            ctx.strokeStyle = '#ff453a';
            ctx.beginPath();
            ctx.moveTo(laserX, headBottomY - 54);
            ctx.lineTo(laserX, bottomLaserHitY);
            ctx.stroke();
            // Bottom spot
            ctx.beginPath(); ctx.arc(laserX, bottomLaserHitY, 3, 0, Math.PI*2); ctx.fill();
        }

        // Thickness output calculation
        // Total gap spacing between calibrated sensor heads is e.g. 240 pixels.
        // Plate base thickness is 12 pixels (representing 220.00 μm in physical scale).
        // Standard thickness reading T = Gap - (A + B).
        // In Single-Head mode: T = Constant - A. (Directly subject to vibration noise!)
        
        let calculatedThickness = 220; // μm baseline
        const pixelToMicron = 1.5; // conversion scale

        if (isDual) {
            // T = Gap - (A + B)
            // A = topReading, B = bottomReading
            // Total Gap = (headBottomY - 54) - (headTopY + 54)
            // T = Gap - topReading - bottomReading
            // Since vibration affects topReading by +vibration and bottomReading by -vibration,
            // (topReading + vibration) + (bottomReading - vibration) = topReading + bottomReading (vibration cancelled!)
            const actualThicknessPixels = (bottomLaserHitY - topLaserHitY); 
            calculatedThickness = actualThicknessPixels * pixelToMicron;
        } else {
            // Single head mode: only Top sensor is active. Calibration assumes bottom is perfectly fixed.
            // But since sheet vibrates, Top distance changes: A_reading = Top_base + Vibration + Defect
            // T_single = Gap_calibrated - A_reading
            const topBaseDistance = (plateY - 6) - (headTopY + 54);
            const variation = topBaseDistance - topReading;
            calculatedThickness = 220 + variation * pixelToMicron;
        }

        // Write to HTML display
        const currentValText = document.getElementById('lkg-current-val');
        if (currentValText) {
            currentValText.textContent = `${calculatedThickness.toFixed(3)} μm`;
        }

        // Push data to plot history
        if (state.lkg.isMeasuring) {
            // Add thermal noise
            const noise = (Math.random() - 0.5) * 0.15;
            state.lkg.history.push(calculatedThickness + noise);
            
            // Limit history buffer to 160 points for presentation spacing
            if (state.lkg.history.length > 160) {
                state.lkg.history.shift();
            }
        }

        // Draw graph overlay (Upper left box area)
        const gX = 30;
        const gY = 25;
        const gW = canvas.width - 60;
        const gH = centerY - 145;

        ctx.fillStyle = 'rgba(5, 5, 8, 0.85)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(gX, gY, gW, gH, 8);
        ctx.fill(); ctx.stroke();

        // Draw grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
        for (let gx = gX; gx < gX + gW; gx += 30) {
            ctx.beginPath(); ctx.moveTo(gx, gY); ctx.lineTo(gx, gY + gH); ctx.stroke();
        }
        for (let gy = gY; gy < gY + gH; gy += 15) {
            ctx.beginPath(); ctx.moveTo(gX, gy); ctx.lineTo(gX + gW, gy); ctx.stroke();
        }

        // Midline (Target 220 μm)
        const gMidY = gY + gH / 2;
        ctx.strokeStyle = 'rgba(48, 209, 88, 0.2)'; // green target line
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gX, gMidY); ctx.lineTo(gX + gW, gMidY);
        ctx.stroke();

        // Upper/Lower tolerance boundary lines (+- 20μm)
        ctx.strokeStyle = 'rgba(255, 69, 58, 0.15)'; // red limits
        ctx.beginPath();
        ctx.moveTo(gX, gMidY - 30); ctx.lineTo(gX + gW, gMidY - 30);
        ctx.moveTo(gX, gMidY + 30); ctx.lineTo(gX + gW, gMidY + 30);
        ctx.stroke();

        // Plot historical data points
        if (state.lkg.history.length > 1) {
            ctx.strokeStyle = isDual ? '#30d158' : '#ff9500'; // Green if stable dual, orange if noisy single
            ctx.lineWidth = 1.8;
            ctx.beginPath();

            const step = gW / 160;
            const pts = state.lkg.history;
            const startOffset = 160 - pts.length;

            for (let i = 0; i < pts.length; i++) {
                const px = gX + (startOffset + i) * step;
                // Graph scale: center is 220μm. Height range spans 170μm to 270μm.
                const val = pts[i];
                const dy = val - 220; // deviation
                
                // 50kHz vs 393kHz rendering simulation:
                // At 50kHz, we draw slightly jagged steps to show lower sampling resolution.
                // At 393kHz, we draw perfectly smooth interpolation.
                let py = gMidY - (dy / 50) * (gH / 2);
                
                if (samplingFreq === 50) {
                    // Introduce a stepping effect
                    const stepY = Math.round(py / 3) * 3;
                    py = stepY;
                }

                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.stroke();
        }

        // Draw labels
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '8px monospace';
        ctx.fillText('270.00 μm (上限)', gX + 8, gY + 10);
        ctx.fillText('170.00 μm (下限)', gX + 8, gY + gH - 5);
        ctx.fillText('220.00 μm (目标厚度)', gX + 8, gMidY - 3);
        ctx.fillStyle = isDual ? '#30d158' : '#ff9500';
        ctx.fillText(isDual ? '对冲滤波开启: 极片厚度趋势稳定' : '单头传感器测距: 数据受振动剧烈波动', gX + 150, gY + 10);
    }

    // 3. VHX-7000 Digital Microscope Simulator
    function drawVhxSimulator() {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;

        const is3D = state.vhx.renderMode === '3d';
        const focusVal = state.vhx.focus; // 0 to 100
        
        // 3D Stitching animation trigger
        if (state.vhx.isStitching) {
            state.vhx.stitchProgress += 0.012;
            state.vhx.focus = Math.floor(state.vhx.stitchProgress * 100);
            
            // Sync slider and label
            const focusSlider = document.getElementById('vhx-focus');
            const valFocusLabel = document.getElementById('val-vhx-focus');
            if (focusSlider) focusSlider.value = state.vhx.focus;
            if (valFocusLabel) valFocusLabel.textContent = state.vhx.focus;

            if (state.vhx.stitchProgress >= 1) {
                state.vhx.isStitching = false;
                state.vhx.stitchProgress = 1;
                state.vhx.focus = 50; // Lock to optimal perfect composite
                if (focusSlider) focusSlider.value = 50;
                if (valFocusLabel) valFocusLabel.textContent = 50;
                
                const vhxResText = document.getElementById('vhx-result-text');
                if (vhxResText) {
                    vhxResText.textContent = state.vhx.renderMode === 'color' ? '2D 全焦超清晰' : '3D 拓扑分析';
                }
                statusText.textContent = 'VHX：超景深拼合成功！已合焦重组出高分辨率微观图景。';
            }
        }

        const isPerfectFocus = state.vhx.stitchProgress === 1 || (!state.vhx.isStitching && focusVal === 50);

        // Micro specimen dimensions
        const specR = 120;
        
        // Blur calculations based on focal depth
        let blur = 0;
        if (!isPerfectFocus) {
            blur = Math.abs(focusVal - 50) * 0.20; 
        }

        // Apply blur to canvas
        if (blur > 0.5) {
            ctx.filter = `blur(${blur}px)`;
        } else {
            ctx.filter = 'none';
        }

        if (!is3D) {
            // Draw 2D Microscopic crack texture
            ctx.fillStyle = '#0f0f11';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Metallic grain gradient background
            const grad = ctx.createRadialGradient(centerX - 30, centerY - 20, 20, centerX, centerY, specR);
            grad.addColorStop(0, '#5e5e63');  // metal highlights
            grad.addColorStop(0.5, '#3a3a3c'); // gray steel grain
            grad.addColorStop(1, '#151518');
            ctx.fillStyle = grad;
            
            ctx.beginPath();
            ctx.arc(centerX, centerY, specR, 0, Math.PI * 2);
            ctx.fill();

            // Draw metal micro grains
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            for (let i = 0; i < 60; i++) {
                const angle = (i * 23) % (Math.PI * 2);
                const r = (i * 19) % (specR - 10);
                ctx.beginPath();
                ctx.arc(centerX + Math.cos(angle)*r, centerY + Math.sin(angle)*r, 3 + (i%4), 0, Math.PI*2);
                ctx.fill();
            }

            // Draw Solder Fatigue Crack Line (Target Defect)
            // Crack becomes sharp or blurry depending on focus
            ctx.strokeStyle = '#050505';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(centerX - 90, centerY - 10);
            ctx.bezierCurveTo(centerX - 30, centerY - 20, centerX + 10, centerY + 15, centerX + 80, centerY + 5);
            ctx.stroke();

            // Deepest core of crack
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(centerX - 80, centerY - 10);
            ctx.bezierCurveTo(centerX - 30, centerY - 18, centerX + 10, centerY + 13, centerX + 70, centerY + 5);
            ctx.stroke();

            // Solder fatigue crystallizing marks
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(centerX, centerY, specR - 10, 0.5, Math.PI - 0.5);
            ctx.stroke();

        } else {
            // Draw 3D Height-Colored wireframe topology of the crack
            ctx.fillStyle = '#030305';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            state.vhx.rotationAngle += 0.007;
            const angleRot = state.vhx.rotationAngle;

            // Generate wireframe grid points
            const gridRows = 16;
            const gridCols = 16;
            const scaleSize = 190;
            const step = scaleSize / gridRows;

            const projectedPoints = [];

            for (let r = 0; r <= gridRows; r++) {
                projectedPoints[r] = [];
                for (let c = 0; c <= gridCols; c++) {
                    const gx = -scaleSize/2 + c * step;
                    const gy = -scaleSize/2 + r * step;

                    // Calculate distance to circular boundary
                    const distToCenter = Math.sqrt(gx*gx + gy*gy);
                    let hHeight = 0;

                    if (distToCenter < specR) {
                        // Solder joint base shape (spherical dome)
                        hHeight = Math.sqrt(specR*specR - distToCenter*distToCenter) * 0.7;

                        // Subtract height along the crack trajectory to represent depth
                        // Crack centerline formula: y_crack = -10 + 0.1 * x^2 (approx curve)
                        const crackY = -15 + 0.003 * gx * gx;
                        const distToCrack = Math.abs(gy - crackY);
                        if (distToCrack < 20) {
                            const crackFactor = (20 - distToCrack) / 20; // 0 to 1
                            hHeight -= 25.4 * crackFactor; // Crack indentation
                        }
                    }

                    // 3D rotations
                    // X-axis tilting
                    const xRotX = gx;
                    const yRotX = gy * Math.cos(0.85) - hHeight * Math.sin(0.85);
                    const zRotX = gy * Math.sin(0.85) + hHeight * Math.cos(0.85);

                    // Y-axis spin
                    const xProj = xRotX * Math.cos(angleRot) - zRotX * Math.sin(angleRot);
                    const yProj = yRotX;
                    const zProj = xRotX * Math.sin(angleRot) + zRotX * Math.cos(angleRot);

                    // Perspective divide projection
                    const perspective = 300 / (300 + zProj);
                    const drawX = centerX + xProj * perspective * 1.25;
                    const drawY = centerY + yProj * perspective * 1.25;

                    projectedPoints[r][c] = { x: drawX, y: drawY, h: hHeight, z: zProj };
                }
            }

            // Draw wireframe meshes with color-coded elevation
            for (let r = 0; r < gridRows; r++) {
                for (let c = 0; c < gridCols; c++) {
                    const p1 = projectedPoints[r][c];
                    const p2 = projectedPoints[r][c+1];
                    const p3 = projectedPoints[r+1][c];

                    // Check bounds to draw only on the specimen circle
                    if (p1.x > centerX - specR*1.5 && p1.x < centerX + specR*1.5 &&
                        p1.y > centerY - specR*1.5 && p1.y < centerY + specR*1.5) {
                        
                        // Map color based on height h (-15 to 80)
                        const normH = (p1.h + 20) / 100; // normalized 0 to 1
                        
                        let strokeC = '';
                        if (normH < 0.2) strokeC = 'rgba(0, 50, 255, 0.3)';     // Blue (Deep Crack)
                        else if (normH < 0.45) strokeC = 'rgba(0, 255, 255, 0.45)'; // Cyan
                        else if (normH < 0.7) strokeC = 'rgba(0, 255, 0, 0.6)';    // Green (Base steel)
                        else if (normH < 0.85) strokeC = 'rgba(255, 255, 0, 0.75)'; // Yellow
                        else strokeC = 'rgba(255, 90, 54, 0.9)';                  // Red (Upper peaks)

                        ctx.strokeStyle = strokeC;

                        // Draw lines
                        ctx.beginPath();
                        ctx.moveTo(p1.x, p1.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.stroke();

                        ctx.beginPath();
                        ctx.moveTo(p1.x, p1.y);
                        ctx.lineTo(p3.x, p3.y);
                        ctx.stroke();
                    }
                }
            }

            // Reset blur filter for drawing labels on HUD
            ctx.filter = 'none';

            // Draw scale indicators
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.font = '8px monospace';
            ctx.fillText('Z轴高程深度分析:', 20, canvas.height - 70);

            const colors = ['#FF5A36', '#ffff00', '#00ff00', '#00ffff', '#0000ff'];
            const labels = ['+80 μm (顶点)', '', '+30 μm', '', '-25 μm (裂缝深处)'];
            for (let i = 0; i < 5; i++) {
                ctx.fillStyle = colors[i];
                ctx.fillRect(20, canvas.height - 60 + (i * 8), 12, 6);
                if (labels[i]) {
                    ctx.fillStyle = 'rgba(255,255,255,0.5)';
                    ctx.fillText(labels[i], 36, canvas.height - 55 + (i * 8));
                }
            }
        }

        ctx.filter = 'none'; // reset filter
    }

    // Start drawing loop on startup
    startSimulatorLoop();
});
