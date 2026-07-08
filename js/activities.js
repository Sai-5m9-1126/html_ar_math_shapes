(function() {
    'use strict';

    // Global namespace
    window.App = window.App || {};

    // ─── GUIDED LESSONS DEFINITIONS ───
    const lessons = [{
        id: 'act1', title: '🔍 Find the Area', icon: '🧮', difficulty: 'easy',
        desc: 'Scan each shape, then calculate its area. Check your answer with the app.',
        steps: [
            'Scan a shape QR code using the AR camera.',
            'Look at the shape in the AR overlay and read its area.',
            'Write down the area on paper.',
            'Scan another shape and compare areas.',
            'Discuss which shape has the largest area.'
        ]
    }, {
        id: 'act2', title: '📏 Perimeter Challenge', icon: '📐', difficulty: 'easy',
        desc: 'Find the perimeter of each shape. Compare and order them.',
        steps: [
            'Scan 3 different shapes.',
            'Read each shape\'s perimeter (P=...) from the AR overlay.',
            'Order the shapes from smallest to largest perimeter.',
            'Check if the shape with the largest area also has the largest perimeter.',
            'Discuss your findings.'
        ]
    }, {
        id: 'act3', title: '🧩 Composite Area', icon: '🧩', difficulty: 'medium',
        desc: 'Place shapes together and calculate the total combined area.',
        steps: [
            'Scan 2-3 shapes and place them in the Workspace.',
            'Switch to "Together" mode to see them grouped.',
            'Read the "Total Area" in the measurement panel.',
            'Calculate the sum of individual areas and compare to the total.',
            'Discuss why the total area is the sum of parts.'
        ]
    }, {
        id: 'act4', title: '📊 Far vs Together', icon: '🔀', difficulty: 'medium',
        desc: 'Compare shapes placed far apart vs placed together.',
        steps: [
            'Scan 3 shapes and position them far apart in Workspace.',
            'Switch to "Far Apart" mode and note individual areas.',
            'Switch to "Together" mode and note the total area.',
            'Drag shapes closer together and observe changes.',
            'Discuss how the total area remains the same regardless of position.'
        ]
    }, {
        id: 'act5', title: '🎯 Circle vs Rectangle', icon: '⭕', difficulty: 'medium',
        desc: 'Compare a circle and a rectangle with similar dimensions.',
        steps: [
            'Scan a circle (e.g., radius 5) and a rectangle (e.g., 6×4).',
            'Compare their areas and perimeters.',
            'Which has a larger area? Which has a larger perimeter?',
            'Discuss why a circle can have the same area as a rectangle.',
            'Try different dimensions and compare.'
        ]
    }, {
        id: 'act6', title: '🏆 Shape Scavenger Hunt', icon: '🔎', difficulty: 'hard',
        desc: 'Find real-world objects that match each shape and scan them.',
        steps: [
            'Find a circular object (e.g., a lid) and scan its QR code.',
            'Find a rectangular object (e.g., a book) and scan it.',
            'Find a square object (e.g., a tile) and scan it.',
            'Find a triangular object (e.g., a wedge) and scan it.',
            'Compare the areas and perimeters of all 4 shapes.',
            'Discuss which real-world object has the largest area.'
        ]
    }];

    // ─── QUIZ CHALLENGES DEFINITIONS ───
    const quizzes = [{
        id: 'quiz1',
        title: '🎯 Target Area Challenge',
        desc: 'Assemble a shape (or composite shapes) in the workspace with a **Total Area** of exactly **25 u²**.',
        evaluate: (area, perimeter) => Math.abs(area - 25) < 0.1,
        successMsg: '🎉 Amazing! You constructed an area of exactly 25 u²!'
    }, {
        id: 'quiz2',
        title: '🧩 Target Perimeter Challenge',
        desc: 'Connect shapes together in "Together" mode to form a composite shape with a **Combined Perimeter** of exactly **24 u**.',
        evaluate: (area, perimeter) => Math.abs(perimeter - 24) < 0.1,
        successMsg: '🎉 Superb! You formed a composite shape with a perimeter of exactly 24 u!'
    }];

    // Active sub-tab inside activities: 'lessons' | 'quiz'
    let activeSubTab = 'lessons';

    function initActivities() {
        const container = document.getElementById('activitiesContainer');
        if (!container) return;

        // Render activities header inside the container
        renderActivitiesUI();
    }

    function renderActivitiesUI() {
        const container = document.getElementById('activitiesContainer');
        if (!container) return;

        let html = `
            <div class="activities-tabs-header" style="display:flex;gap:8px;margin-bottom:16px;">
                <button id="btnSubTabLessons" class="btn ${activeSubTab === 'lessons' ? 'btn-primary' : 'btn-outline'}" style="flex:1;justify-content:center;">📚 Guided Lessons</button>
                <button id="btnSubTabQuiz" class="btn ${activeSubTab === 'quiz' ? 'btn-primary' : 'btn-outline'}" style="flex:1;justify-content:center;">🏆 Interactive Quiz</button>
            </div>
            <div id="activitiesSubContent"></div>
        `;
        container.innerHTML = html;

        // Bind sub-tabs
        document.getElementById('btnSubTabLessons').addEventListener('click', () => {
            App.sound.tick();
            activeSubTab = 'lessons';
            renderActivitiesUI();
        });
        document.getElementById('btnSubTabQuiz').addEventListener('click', () => {
            App.sound.tick();
            activeSubTab = 'quiz';
            renderActivitiesUI();
        });

        // Render contents based on active tab
        if (activeSubTab === 'lessons') {
            renderLessons();
        } else {
            renderQuiz();
        }
    }

    // ─── LESSONS RENDERER ───
    function renderLessons() {
        const subContent = document.getElementById('activitiesSubContent');
        if (!subContent) return;

        let html = '';
        lessons.forEach((act) => {
            const isActive = App.state.currentActivity === act.id;
            const progress = App.state.activityProgress[act.id] || {};
            
            // Calculate completed steps
            let completedCount = 0;
            act.steps.forEach((_, idx) => {
                if (progress[idx]) completedCount++;
            });
            const progressPct = Math.round((completedCount / act.steps.length) * 100);

            html += `
                <div class="activity-card ${isActive ? 'active-activity' : ''}" data-id="${act.id}">
                    <div class="top-row">
                        <div class="title"><span class="icon">${act.icon}</span>${act.title}</div>
                        <span class="difficulty ${act.difficulty}">${act.difficulty}</span>
                    </div>
                    <div class="desc">${act.desc}</div>
                    <div class="progress-bar"><div class="progress-bar-fill" style="width:${progressPct}%"></div></div>
                    
                    <div class="steps" style="${isActive ? 'display:block;' : 'display:none;'}">
                        <ol style="list-style:none;padding:0;margin:12px 0 0 0;">
                            ${act.steps.map((step, idx) => {
                                const done = progress[idx] || false;
                                return `
                                    <li class="${done ? 'completed' : ''}" data-actid="${act.id}" data-step="${idx}" style="display:flex;align-items:center;gap:10px;padding:8px 12px;margin-bottom:4px;background:var(--c-surface);border:1px solid var(--c-border);border-radius:var(--r-sm);cursor:pointer;font-size:13.5px;">
                                        <span class="step-check ${done ? 'checked' : ''}" style="width:18px;height:18px;border-radius:4px;border:1.5px solid var(--c-border);display:flex;align-items:center;justify-content:center;font-size:11px;color:${done ? '#fff' : 'transparent'};background:${done ? 'var(--c-success)' : 'transparent'};">${done ? '✓' : ''}</span>
                                        <span>${step}</span>
                                    </li>
                                `;
                            }).join('')}
                        </ol>
                        <button class="action-btn" data-actid="${act.id}" style="margin-top:10px;padding:8px 16px;font-size:13px;" aria-label="Start lesson">📷 Open Camera & Scan</button>
                    </div>
                </div>
            `;
        });

        subContent.innerHTML = html;

        // Bind clicks
        subContent.querySelectorAll('.activity-card').forEach(card => {
            const id = card.dataset.id;
            card.addEventListener('click', (e) => {
                if (e.target.closest('li') || e.target.closest('.action-btn')) return;
                App.sound.tick();
                App.state.currentActivity = App.state.currentActivity === id ? null : id;
                renderLessons();
            });

            // Step click toggles
            card.querySelectorAll('li').forEach(li => {
                li.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const actId = li.dataset.actid;
                    const stepIdx = parseInt(li.dataset.step);
                    const progressMap = App.state.activityProgress[actId] || {};
                    
                    const isDone = !progressMap[stepIdx];
                    progressMap[stepIdx] = isDone;
                    App.state.activityProgress[actId] = progressMap;
                    App.state.save();
                    
                    App.sound.tick();
                    renderLessons();

                    // Check if complete
                    const act = lessons.find(a => a.id === actId);
                    let allDone = true;
                    for (let i = 0; i < act.steps.length; i++) {
                        if (!progressMap[i]) { allDone = false; break; }
                    }
                    if (allDone) {
                        App.sound.complete();
                        App.showToast('🎉 Lesson Activity Completed!', 'success');
                        launchConfetti();
                    }
                });
            });

            // Open camera button
            const actionBtn = card.querySelector('.action-btn');
            if (actionBtn) {
                actionBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    App.sound.tick();
                    
                    // Switch to scanner tab
                    const tabBtn = document.querySelector('[data-tab="scanner"]');
                    if (tabBtn) tabBtn.click();
                    
                    // Start camera
                    App.scanner.start();
                });
            }
        });
    }

    // ─── QUIZ RENDERER ───
    function renderQuiz() {
        const subContent = document.getElementById('activitiesSubContent');
        if (!subContent) return;

        let html = '';
        quizzes.forEach((quiz) => {
            const solved = App.state.activityProgress[quiz.id] === true;
            
            html += `
                <div class="activity-card" style="border-left: 4px solid ${solved ? 'var(--c-success)' : 'var(--c-primary)'}; padding: 18px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <h4 style="font-family:var(--font-heading); font-size:16px;">${quiz.title}</h4>
                        <span class="difficulty ${solved ? 'easy' : 'hard'}" style="background:${solved ? 'rgba(16, 185, 129, 0.12)' : 'rgba(109, 40, 217, 0.1)'}; color:${solved ? '#059669' : 'var(--c-primary)'}; font-size:11px; padding:3px 12px; border-radius:100px;">
                            ${solved ? '✅ Solved' : '⏳ Incomplete'}
                        </span>
                    </div>
                    <p style="font-size:13.5px; color:var(--c-text-secondary); margin-top:8px; line-height:1.5;">${quiz.desc}</p>
                    
                    <div style="margin-top:14px; display:flex; gap:10px;">
                        <button class="btn btn-outline btn-quiz-goto" data-quizid="${quiz.id}" style="padding:6px 14px; font-size:12.5px;">📐 Open Workspace</button>
                        ${solved ? `<button class="btn btn-success btn-quiz-reset" data-quizid="${quiz.id}" style="padding:6px 14px; font-size:12.5px;">🔄 Reset Quiz</button>` : ''}
                    </div>
                </div>
            `;
        });

        subContent.innerHTML = html;

        // Bind buttons
        subContent.querySelectorAll('.btn-quiz-goto').forEach(btn => {
            btn.addEventListener('click', () => {
                App.sound.tick();
                // Switch to workspace tab
                const tabBtn = document.querySelector('[data-tab="workspace"]');
                if (tabBtn) tabBtn.click();
            });
        });

        subContent.querySelectorAll('.btn-quiz-reset').forEach(btn => {
            btn.addEventListener('click', () => {
                App.sound.tick();
                const quizId = btn.dataset.quizid;
                App.state.activityProgress[quizId] = false;
                App.state.save();
                renderQuiz();
                App.showToast('Challenge reset', 'info');
            });
        });
    }

    // ─── DYNAMIC QUIZ RUNTIME CHECK ───
    // This function is hooked into App.workspace.updateMeasurements()
    function checkQuizChallenge(area, perimeter) {
        if (App.state.shapes.length === 0) return;

        quizzes.forEach(quiz => {
            const alreadySolved = App.state.activityProgress[quiz.id] === true;
            if (alreadySolved) return;

            // Run evaluation formula
            const pass = quiz.evaluate(area, perimeter);
            if (pass) {
                App.state.activityProgress[quiz.id] = true;
                App.state.save();
                
                App.sound.complete();
                App.showToast(quiz.successMsg, 'success');
                launchConfetti();
                
                // If currently on the quiz tab, refresh it
                if (activeSubTab === 'quiz') {
                    renderQuiz();
                }
            }
        });
    }

    // ─── CONFETTI BLAST EFFECT ───
    function launchConfetti() {
        const confettiContainer = document.getElementById('confettiContainer');
        if (!confettiContainer) return;

        const colors = ['#6d28d9', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4'];
        const particleCount = 50;

        for (let i = 0; i < particleCount; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = Math.random() * 100 + '%';
            piece.style.background = colors[Math.floor(Math.random() * colors.length)];
            piece.style.animationDelay = Math.random() * 0.4 + 's';
            piece.style.animationDuration = (2 + Math.random() * 1.5) + 's';
            piece.style.width = (6 + Math.random() * 8) + 'px';
            piece.style.height = (6 + Math.random() * 8) + 'px';
            piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '3px';
            confettiContainer.appendChild(piece);
        }

        setTimeout(() => {
            confettiContainer.innerHTML = '';
        }, 3500);
    }

    // Expose activities module
    App.activities = {
        init: initActivities,
        render: renderActivitiesUI,
        checkQuizChallenge: checkQuizChallenge
    };
})();
