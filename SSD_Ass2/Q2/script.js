function startTime() {
  const today = new Date();
  document.getElementById("txt").innerHTML = today.toLocaleString();
  setTimeout(startTime, 1000);
}

document.addEventListener("DOMContentLoaded", () => {
  const lastModified = new Date(document.lastModified);
  document.getElementById("lastUpdated").innerHTML += lastModified.toDateString();
});

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    document.querySelector(link.getAttribute('href')).scrollIntoView({ behavior: 'smooth' });
  });
});

const darkModeToggle = document.getElementById("darkModeToggle");
darkModeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark-mode");
});
