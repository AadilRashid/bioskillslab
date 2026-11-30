function initQuiz(container, chId) {
  const allQuestions = container.querySelectorAll('.quiz-question');
  const initialHTML = container.innerHTML; // pristine markup, used by Retry Quiz
  const scoreEl = container.querySelector('.quiz-score');
  let score = 0;
  let answered = 0;
  let activeCount = 0;

  allQuestions.forEach((q, idx) => {
    activeCount++;
    const type = q.dataset.type || 'choice';

    if (type === 'choice') {
      const options = q.querySelectorAll('.quiz-option');
      const correct = q.dataset.answer;
      const explanation = q.querySelector('.quiz-explanation');

      options.forEach(opt => {
        opt.addEventListener('click', () => {
          if (opt.classList.contains('disabled')) return;
          options.forEach(o => o.classList.add('disabled'));
          answered++;
          if (opt.dataset.value === correct) {
            opt.classList.add('correct');
            score++;
            if (explanation) {
              explanation.classList.add('show', 'correct-exp');
              explanation.textContent = '✓ Correct! ' + (explanation.dataset.text || '');
            }
          } else {
            opt.classList.add('wrong');
            options.forEach(o => { if (o.dataset.value === correct) o.classList.add('correct'); });
            if (explanation) {
              explanation.classList.add('show', 'wrong-exp');
              explanation.textContent = '✗ ' + (explanation.dataset.text || '');
            }
          }
          if (answered === activeCount) showScore();
        });
      });
    }

    if (type === 'terminal') {
      const termInput = q.querySelector('.quiz-terminal-input');
      const checkBtn = q.querySelector('.quiz-check');
      const expected = q.dataset.answer;
      const explanation = q.querySelector('.quiz-explanation');
      const resultEl = q.querySelector('.quiz-terminal-result');

      checkBtn.addEventListener('click', () => {
        const userCmd = termInput.value.trim();
        answered++;
        const normalize = s => s.replace(/\s+/g, ' ').replace(/['"]/g, '').trim();
        const answers = expected.split('||').map(normalize);
        if (answers.includes(normalize(userCmd))) {
          score++;
          resultEl.innerHTML = '<span style="color:var(--green)">✓ Correct!</span>';
          termInput.style.borderColor = 'var(--green)';
          if (explanation) { explanation.classList.add('show', 'correct-exp'); explanation.textContent = '✓ ' + (explanation.dataset.text || ''); }
        } else {
          resultEl.innerHTML = `<span style="color:var(--red)">✗ Expected: <code>${expected.split('||')[0]}</code></span>`;
          termInput.style.borderColor = 'var(--red)';
          if (explanation) { explanation.classList.add('show', 'wrong-exp'); explanation.textContent = '✗ ' + (explanation.dataset.text || ''); }
        }
        checkBtn.disabled = true;
        termInput.disabled = true;
        if (answered === activeCount) showScore();
      });
      termInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !checkBtn.disabled) checkBtn.click(); });
    }

    if (type === 'fillin') {
      const fillInput = q.querySelector('.quiz-fill-input');
      const checkBtn = q.querySelector('.quiz-check');
      const expected = q.dataset.answer;
      const explanation = q.querySelector('.quiz-explanation');

      checkBtn.addEventListener('click', () => {
        answered++;
        const userAns = fillInput.value.trim().toLowerCase();
        const answers = expected.toLowerCase().split('||');
        if (answers.includes(userAns)) {
          score++;
          fillInput.style.borderColor = 'var(--green)';
          if (explanation) { explanation.classList.add('show', 'correct-exp'); explanation.textContent = '✓ ' + (explanation.dataset.text || ''); }
        } else {
          fillInput.style.borderColor = 'var(--red)';
          if (explanation) { explanation.classList.add('show', 'wrong-exp'); explanation.textContent = '✗ Answer: ' + expected.split('||')[0] + '. ' + (explanation.dataset.text || ''); }
        }
        checkBtn.disabled = true;
        fillInput.disabled = true;
        if (answered === activeCount) showScore();
      });
      fillInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !checkBtn.disabled) checkBtn.click(); });
    }
  });

  function showScore() {
    if (!scoreEl) return;
    const pct = Math.round((score / activeCount) * 100);
    scoreEl.style.display = 'block';
    scoreEl.innerHTML = `
      <div class="score-num">${score}/${activeCount}</div>
      <h3>${pct >= 80 ? '🎉 Excellent!' : pct >= 50 ? '👍 Good effort!' : '📖 Keep studying!'}</h3>
      <p>You scored ${pct}%</p>
      <button class="quiz-reset">Retry Quiz</button>`;
    const retryBtn = scoreEl.querySelector('button');
    if (retryBtn) retryBtn.addEventListener('click', () => { container.innerHTML = initialHTML; initQuiz(container, chId); });
  }
}
