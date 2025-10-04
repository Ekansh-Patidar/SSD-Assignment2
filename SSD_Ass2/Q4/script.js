// Global variables to store game state
let humanChoice = null; // Stores human player's choice
let computerChoice = null; // Stores computer player's choice
let gamesPlayed = 0; // Counter for total games played
let humanWins = 0; // Counter for human wins
let computerWins = 0; // Counter for computer wins

// Payoff matrix for the game
// Format: payoffMatrix[humanChoice][computerChoice] = [humanPayoff, computerPayoff]
const payoffMatrix = {
    'Go': {
        'Go': [-10, -10],   // Both go = crash (worst outcome)
        'Stop': [1, -1]     // Human goes, computer stops (human benefits)
    },
    'Stop': {
        'Go': [-1, 1],     // Human stops, computer goes (computer benefits)
        'Stop': [0, 0]      // Both stop (safe but no progress)
    }
};

// Function to set human player's choice
function setHumanChoice(choice) {
    // Store the human's choice in global variable
    humanChoice = choice;
    
    // Update the display to show selected choice
    document.getElementById('human-choice').innerHTML = `<strong>Choice: ${choice}</strong>`;
    
    // Enable the play button once choice is made
    document.getElementById('play-btn').disabled = false;
    
    // Add visual feedback with a brief animation
    document.getElementById('human-choice').style.color = choice === 'Go' ? '#48bb78' : '#f56565';
}

// Function to generate computer's random choice
function generateComputerChoice() {
    // Generate random number between 0 and 1
    const random = Math.random();
    
    // 50% chance for either Go or Stop (random strategy)
    return random < 0.5 ? 'Go' : 'Stop';
}

// Main game function that executes a round
function playGame() {
    // Check if human has made a choice
    if (!humanChoice) {
        alert('Please select your choice first!');
        return;
    }

    // Generate computer's random choice
    computerChoice = generateComputerChoice();
    
    // Display computer's choice with animation delay for suspense
    document.getElementById('computer-choice').innerHTML = 'Thinking...';
    
    // Add suspense with setTimeout
    setTimeout(() => {
        // Display computer's choice
        document.getElementById('computer-choice').innerHTML = `<strong>Choice: ${computerChoice}</strong>`;
        document.getElementById('computer-choice').style.color = computerChoice === 'Go' ? '#48bb78' : '#f56565';
        
        // Calculate payoffs based on choices
        const payoffs = payoffMatrix[humanChoice][computerChoice];
        const humanPayoff = payoffs[0];
        const computerPayoff = payoffs[1];
        
        // Determine the outcome and update statistics
        let resultMessage = '';
        if (humanPayoff > computerPayoff) {
            // Human wins this round
            resultMessage = '🎉 Human Wins This Round!';
            humanWins++;
        } else if (computerPayoff > humanPayoff) {
            // Computer wins this round
            resultMessage = '🤖 Computer Wins This Round!';
            computerWins++;
        } else {
            // Draw (both stopped)
            resultMessage = '🤝 Draw! Both played safe.';
        }
        
        // Display the result with payoffs
        document.getElementById('result').innerHTML = `
            <div class="result-text">${resultMessage}</div>
            <div class="payoffs">
                Human: ${humanPayoff} points | Computer: ${computerPayoff} points
            </div>
        `;
        
        // Increment games played counter
        gamesPlayed++;
        
        // Update statistics display
        document.getElementById('games-played').textContent = gamesPlayed;
        document.getElementById('human-wins').textContent = humanWins;
        document.getElementById('computer-wins').textContent = computerWins;
        
        // Reset choices for next round
        resetRound();
    }, 1000); // 1 second delay for suspense
}

// Function to reset the game for next round
function resetRound() {
    // Reset choice variables
    humanChoice = null;
    computerChoice = null;
    
    // Reset human choice display after a delay
    setTimeout(() => {
        document.getElementById('human-choice').innerHTML = 'Select your choice';
        document.getElementById('human-choice').style.color = '#4a5568';
        document.getElementById('computer-choice').innerHTML = 'Waiting...';
        document.getElementById('computer-choice').style.color = '#4a5568';
        document.getElementById('play-btn').disabled = true;
    }, 3000); // 3 second delay to show results
}

// Initialize the game on page load
window.onload = function() {
    // Display initial message
    console.log('Stoplight Game initialized - Nash Equilibrium Demonstration');
};