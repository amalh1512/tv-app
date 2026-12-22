const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const cards = document.querySelector("#cards");
const statusLine = document.querySelector("#status");
const genreSelect = document.querySelector("#genre");
const languageSelect = document.querySelector("#language");
const sortSelect = document.querySelector("#sort");

// המידע שמשתנה
let shows = [];
let message = "";
let genre = "all";
let language = "all";
const onlyFavBox = document.querySelector("#only-fav");
let favorites = JSON.parse(localStorage.getItem("favorites")) || [];

// בונה את הדף לפי המשתנים
function render() {
    const source = onlyFavBox.checked ? favorites : shows;
  // רשימת השפות, בלי כפילויות
  const languages = [...new Set(source.map((show) => show.language).filter(Boolean))].sort();
  if (!languages.includes(language)) language = "all";
  languageSelect.innerHTML =
    `<option value="all">הכול</option>` +
    languages.map((l) => `<option value="${l}">${l}</option>`).join("");
  languageSelect.value = language;

  const visible = source.filter((show) =>
    (genre === "all" || show.genres.includes(genre)) &&
    (language === "all" || show.language === language)
  );

  statusLine.textContent = message || (visible.length === 0 ? "לא נמצא" : "");

  if (sortSelect.value === "rating") {
  visible.sort((a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0));
}
if (sortSelect.value === "newest") {
  visible.sort((a, b) => (b.premiered ?? "").localeCompare(a.premiered ?? ""));
}

  cards.innerHTML = visible.slice(0, 100).map((show) => `
    <article>
      <h2>${show.name}</h2>
      ${show.image ? `<img src="${show.image.medium}" alt="${show.name}">` : "<p>אין תמונה</p>"}      <p>דירוג: ${show.rating.average ?? "אין"}</p>
      <p dir="ltr">${show.genres.join(", ")}</p>
      <button data-id="${show.id}">${favorites.some((f) => f.id === show.id) ? "★ הסרה" : "☆ הוספה"}</button>
    </article>
  `).join("");
}

// מביא סדרות מהשרת
async function loadShows(query) {
  shows = [];
  message = "טוען...";
  render();

  try {
    if (query) {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("שגיאת שרת");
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
    message = "משהו השתבש, נסי שוב";
  }
  render();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  loadShows(input.value);
});

sortSelect.addEventListener("change", render);

genreSelect.addEventListener("change", () => {
  genre = genreSelect.value;
  render();
});

languageSelect.addEventListener("change", () => {
  language = languageSelect.value;
  render();
});
onlyFavBox.addEventListener("change", render);

cards.addEventListener("click", (event) => {
  if (event.target.tagName !== "BUTTON") return;
  const id = Number(event.target.dataset.id);

  if (favorites.some((f) => f.id === id)) {
    favorites = favorites.filter((f) => f.id !== id);
  } else {
    favorites.push(shows.find((show) => show.id === id));
  }
  localStorage.setItem("favorites", JSON.stringify(favorites));
  render();
});
loadShows("");