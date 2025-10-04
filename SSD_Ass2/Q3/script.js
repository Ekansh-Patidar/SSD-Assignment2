/* script.js
   Two-container jigsaw:
   - tray (left) and gapless puzzle grid (right) side-by-side on large screens
   - pointer drag (mouse + touch)
   - green outline when piece placed correctly
   - Start & Reset, timer, moves
*/

document.addEventListener('DOMContentLoaded', () => {
  // DOM
  const fileInput = document.getElementById('imgFile');
  const startBtn  = document.getElementById('startBtn');
  const resetBtn  = document.getElementById('resetBtn');
  const difficulty = document.getElementById('difficulty');

  const tray = document.getElementById('tray');
  const puzzleGrid = document.getElementById('puzzleGrid');

  const timerEl = document.getElementById('timer');
  const movesEl = document.getElementById('moves');

  // map difficulty -> rows, cols
  const gridMap = {
    5:  [1,5],
    20: [4,5],
    40: [5,8],
    80: [8,10],
    100:[10,10]
  };

  // state
  let imageURL = null;
  let pieces = [];     // piece elements
  let rows=0, cols=0;
  let tileW=0, tileH=0, boardW=0, boardH=0;
  let moveCount=0;
  let timerId=null, startTime=null;

  // enable start when file chosen
  fileInput.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (!f) { imageURL = null; startBtn.disabled = true; return; }
    imageURL = URL.createObjectURL(f);
    startBtn.disabled = false;
  });

  startBtn.addEventListener('click', () => {
    if (!imageURL) { alert('Please upload an image first'); return; }
    buildPuzzle(imageURL);
  });

  resetBtn.addEventListener('click', () => {
    if (!pieces.length) return;
    // move any piece in slots back to tray
    const slots = puzzleGrid.querySelectorAll('.slot');
    slots.forEach(slot => {
      if (slot.firstChild) {
        tray.appendChild(slot.firstChild);
        slot.classList.remove('filled','correct');
      }
    });
    shuffleTray();
    moveCount = 0;
    movesEl.textContent = moveCount;
    restartTimer();
  });

  // Build puzzle: grid and pieces
  function buildPuzzle(imgSrc) {
  clearTimer();
  movesEl.textContent = "0";
  tray.innerHTML = "";
  puzzleGrid.innerHTML = "";

  const pieceCount = parseInt(difficulty.value, 10);
  [rows, cols] = gridMap[pieceCount] || [4, 5];

  const GRID_SIZE = 480; // Fixed size for both grids
  tileW = GRID_SIZE / cols;
  tileH = GRID_SIZE / rows;

  const img = new Image();
  img.onload = () => {
    // Puzzle grid setup
    puzzleGrid.style.gridTemplateColumns = `repeat(${cols}, ${tileW}px)`;
    puzzleGrid.style.gridTemplateRows = `repeat(${rows}, ${tileH}px)`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const slot = document.createElement("div");
        slot.className = "slot";
        slot.dataset.index = idx;
        slot.style.width = `${tileW}px`;
        slot.style.height = `${tileH}px`;
        puzzleGrid.appendChild(slot);
      }
    }

    // Create pieces
    pieces = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const piece = document.createElement("div");
        piece.className = "piece";
        piece.dataset.index = idx;
        piece.style.width = `${tileW}px`;
        piece.style.height = `${tileH}px`;
        piece.style.backgroundImage = `url("${imgSrc}")`;
        piece.style.backgroundSize = `${GRID_SIZE}px ${GRID_SIZE}px`;
        piece.style.backgroundPosition = `-${c * tileW}px -${r * tileH}px`;
        piece.addEventListener("pointerdown", onPointerDownPiece);
        pieces.push(piece);
      }
    }

    // Tray grid setup (fixed like puzzle)
    tray.style.gridTemplateColumns = `repeat(${cols}, ${tileW}px)`;
    tray.style.gridTemplateRows = `repeat(${rows}, ${tileH}px)`;

    // Fill tray slots
    const shuffledPieces = pieces.sort(() => Math.random() - 0.5);
    shuffledPieces.forEach((piece) => tray.appendChild(piece));

    // Fill empty tray slots if needed
    const totalSlots = rows * cols;
    const currentPieces = tray.querySelectorAll(".piece").length;
    for (let i = currentPieces; i < totalSlots; i++) {
      const empty = document.createElement("div");
      empty.className = "slot";
      empty.style.width = `${tileW}px`;
      empty.style.height = `${tileH}px`;
      tray.appendChild(empty);
    }

    resetBtn.disabled = false;
    startTimer();
  };
  img.src = imgSrc;
}




  // shuffle array and append to tray
  function shuffleTray(){
    pieces.sort(()=>Math.random()-0.5);
    tray.innerHTML = '';
    pieces.forEach(p=>{
      // ensure piece styling valid for tray (size)
      p.style.position = '';
      p.style.left = '';
      p.style.top = '';
      p.style.zIndex = '';
      p.style.width = `${tileW}px`;
      p.style.height = `${tileH}px`;
      p.classList.remove('dragging');
      tray.appendChild(p);
    });
  }

  // pointer drag implementation
  let active = null;
  let origin = null;
  let offsetX=0, offsetY=0;

  function onPointerDownPiece(e){
    // only primary button
    if (e.button && e.button !== 0) return;
    e.preventDefault();

    active = e.currentTarget;
    origin = active.parentElement;

    const rect = active.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;

    // make floating
    active.classList.add('dragging');
    active.style.width = `${rect.width}px`;
    active.style.height = `${rect.height}px`;
    active.style.position = 'fixed';
    active.style.left = `${rect.left}px`;
    active.style.top  = `${rect.top}px`;
    active.style.zIndex = 2000;
    active.style.pointerEvents = 'none'; // so elementFromPoint can see what's below if needed

    document.body.appendChild(active);

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }

  function onPointerMove(e){
    if (!active) return;
    e.preventDefault();
    active.style.left = `${e.clientX - offsetX}px`;
    active.style.top  = `${e.clientY - offsetY}px`;
  }

  function onPointerUp(e){
    if (!active) return;
    e.preventDefault();

    // temporarily hide active so we can detect underlying element
    active.style.visibility = 'hidden';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    active.style.visibility = '';

    // find nearest slot or tray
    const slot = el && el.closest && el.closest('.slot');
    const onTray = el && (el.closest && (el.closest('#piecesTray') || el.closest('#tray')));

    if (slot){
      // if slot already has a piece and different from active, send that piece back to tray
      if (slot.firstChild && slot.firstChild !== active){
        tray.appendChild(slot.firstChild);
        slot.classList.remove('filled','correct');
      }

      // append active into slot
      slot.appendChild(active);
      // reset inline styles so it fills slot
      active.style.position = '';
      active.style.left = '';
      active.style.top = '';
      active.style.zIndex = '';
      active.style.width = '100%';
      active.style.height = '100%';
      active.style.pointerEvents = '';

      // increment moves if moved from different parent
      if (origin !== slot){
        moveCount++;
        movesEl.textContent = moveCount;
      }

      // mark filled / correctness
      slot.classList.add('filled');
      if (slot.dataset.index === active.dataset.index){
        slot.classList.add('correct');
      } else {
        slot.classList.remove('correct');
      }
    }
    else if (onTray){
      // dropped on tray area -> append to tray
      tray.appendChild(active);
      active.style.position = '';
      active.style.left = '';
      active.style.top = '';
      active.style.zIndex = '';
      active.style.width = `${tileW}px`;
      active.style.height = `${tileH}px`;
      active.style.pointerEvents = '';

      // if was from slot remove filled/correct class from origin
      if (origin && origin.classList && origin.classList.contains('slot')){
        origin.classList.remove('filled','correct');
      }

      if (origin !== tray){
        moveCount++;
        movesEl.textContent = moveCount;
      }
    }
    else {
      // dropped elsewhere -> return to origin
      if (origin && origin.classList && origin.classList.contains('slot')){
        origin.appendChild(active);
        active.style.position = '';
        active.style.left = '';
        active.style.top = '';
        active.style.zIndex = '';
        active.style.width = '100%';
        active.style.height = '100%';
        active.style.pointerEvents = '';
        // ensure correctness marker restored
        if (origin.dataset.index === active.dataset.index) origin.classList.add('correct');
        else origin.classList.remove('correct');
      } else {
        // return to tray
        tray.appendChild(active);
        active.style.position = '';
        active.style.left = '';
        active.style.top = '';
        active.style.zIndex = '';
        active.style.width = `${tileW}px`;
        active.style.height = `${tileH}px`;
        active.style.pointerEvents = '';
      }
    }

    // cleanup
    active.classList.remove('dragging');
    active = null;
    origin = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);

    // check completion
    checkCompletion();
  }

  // completion check
  function checkCompletion(){
    const slotEls = puzzleGrid.querySelectorAll('.slot');
    if (!slotEls.length) return;
    for (const slot of slotEls){
      if (!slot.firstChild) return;
      if (slot.dataset.index !== slot.firstChild.dataset.index) return;
    }
    // all matched
    clearTimer();
    setTimeout(()=>{
      alert(`🎉 Completed! Time: ${timerEl.textContent} | Moves: ${moveCount}`);
    }, 120);
  }

  // timer helpers
  function startTimer(){
    clearTimer();
    startTime = Date.now();
    timerEl.textContent = '00:00';
    timerId = setInterval(()=>{
      timerEl.textContent = formatElapsed(Date.now() - startTime);
    }, 500);
  }
  function restartTimer(){
    startTime = Date.now();
  }
  function clearTimer(){
    if (timerId){ clearInterval(timerId); timerId = null; }
  }
  function formatElapsed(ms){
    const s = Math.floor(ms/1000);
    const m = Math.floor(s/60);
    return `${String(m).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
  }

  // initial UI state
  startBtn.disabled = true;
  resetBtn.disabled = true;
});
