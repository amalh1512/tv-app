const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const cards = document.querySelector("#cards");
const statusLine = document.querySelector("#status");
const statsLine = document.querySelector("#stats");
const genreSelect = document.querySelector("#genre");
const languageSelect = document.querySelector("#language");
const sortSelect = document.querySelector("#sort");
const onlyFavBox = document.querySelector("#only-fav");
const favCount = document.querySelector("#fav-count");
const loadMoreButton = document.querySelector("#load-more");
const darkButton = document.querySelector("#dark-mode");
const countLine = document.querySelector("#count");
const topButton = document.querySelector("#to-top");

// המידע שמשתנה
let shows = [];
let message = "";
let genre = "all";
let language = "all";
let limit = 50; // כמה כרטיסים מציגים
let favorites = JSON.parse(localStorage.getItem("favorites")) || [];

function isFavorite(id) {
  return favorites.some((f) => f.id === id);
}

// בונה את הדף לפי המשתנים
function render() {
  favCount.textContent = favorites.length;
  const source = onlyFavBox.checked ? favorites : shows;

  // רשימת השפות, בלי כפילויות
  const languages = [...new Set(source.map((show) => show.language).filter(Boolean))].sort();
  if (!languages.includes(language)) language = "all";
  languageSelect.innerHTML =
    `<option value="all">All</option>` +
    languages.map((l) => `<option value="${l}">${l}</option>`).join("");
  languageSelect.value = language;

  // סינון
  const visible = source.filter((show) =>
    (genre === "all" || show.genres.includes(genre)) &&
    (language === "all" || show.language === language)
  );

  // מיון
  if (sortSelect.value === "rating") {
    visible.sort((a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0));
  }
  if (sortSelect.value === "newest") {
    visible.sort((a, b) => (b.premiered ?? "").localeCompare(a.premiered ?? ""));
  }

  statusLine.textContent = message || (visible.length === 0 ? "No shows found" : "");

  // הסדרה עם הדירוג הכי גבוה
  const best = visible.reduce(
    (top, show) => (show.rating.average ?? 0) > (top?.rating.average ?? 0) ? show : top,
    null
  );
  statsLine.textContent = best ? `🏆 Top rated: ${best.name} (${best.rating.average})` : (visible.length ? "🏆 No ratings for these shows" : "");

  countLine.textContent = visible.length
    ? `Showing ${Math.min(limit, visible.length)} of ${visible.length} shows`
    : "";

  cards.innerHTML = visible.slice(0, limit).map((show) => `
    <article>
      <h2 translate="no">${show.name}</h2>
      ${show.image ? `<img src="${show.image.medium}" alt="${show.name}">` : "<p>No image</p>"}
      <p>Rating: ${show.rating.average ?? "N/A"}</p>
      <p>${show.genres.join(", ") || "No genre"}</p>
      <p>Year: ${show.premiered ? show.premiered.slice(0, 4) : "N/A"}</p>
      <details>
        <summary>📖 Summary</summary>
        <div>${show.summary ?? "No summary"}</div>
      </details>
      <button data-id="${show.id}">${isFavorite(show.id) ? "★ Remove" : "☆ Add"}</button>
    </article>
  `).join("");

  // הכפתור מופיע רק אם יש עוד סדרות
  loadMoreButton.hidden = visible.length <= limit;
}

// מביא סדרות מהשרת
async function loadShows(query) {
  shows = [];
  limit = 50;
  message = "Loading...";
  render();

  try {
    if (query) {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      shows = data.map((result) => result.show);
    } else {
      const pages = [0, 100, 200, 250, 300];
      const results = await Promise.all(pages.map(async (page) => {
        const res = await fetch(`https://api.tvmaze.com/shows?page=${page}`);
        return res.ok ? res.json() : [];
      }));
      shows = results.flat();
    }
    message = "";
  } catch (error) {
    console.error(error);
    message = "Something went wrong, please try again";
  }
  render();
}

// ----- אירועים -----
form.addEventListener("submit", (event) => {
  event.preventDefault();
  onlyFavBox.checked = false;
  loadShows(input.value);
});

genreSelect.addEventListener("change", () => {
  genre = genreSelect.value;
  limit = 50;
  render();
});

languageSelect.addEventListener("change", () => {
  language = languageSelect.value;
  limit = 50;
  render();
});

sortSelect.addEventListener("change", render);
onlyFavBox.addEventListener("change", render);

// הוספה והסרה ממועדפים
cards.addEventListener("click", (event) => {
  if (event.target.tagName !== "BUTTON") return;
  const id = Number(event.target.dataset.id);

  if (isFavorite(id)) {
    favorites = favorites.filter((f) => f.id !== id);
  } else {
    favorites.push(shows.find((show) => show.id === id));
  }
  localStorage.setItem("favorites", JSON.stringify(favorites));
  render();
});

// הגרלת סדרה
document.querySelector("#surprise").addEventListener("click", () => {
  render();
  const all = cards.querySelectorAll("article");
  if (all.length === 0) return;

  const random = Math.floor(Math.random() * all.length);
  all.forEach((card, i) => card.hidden = i !== random);
});

// עוד 50 כרטיסים
loadMoreButton.addEventListener("click", () => {
  limit += 50;
  render();
});

// מצב כהה, נשמר גם אחרי רענון
function setDarkMode(on) {
  document.body.classList.toggle("dark", on);
  darkButton.textContent = on ? "☀️ Light mode" : "🌙 Dark mode";
  localStorage.setItem("dark", on);
}

darkButton.addEventListener("click", () => {
  setDarkMode(!document.body.classList.contains("dark"));
});

// כפתור חזרה למעלה, מופיע רק אחרי גלילה
window.addEventListener("scroll", () => {
  topButton.hidden = window.scrollY < 300;
});

topButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

setDarkMode(localStorage.getItem("dark") === "true");
loadShows("");