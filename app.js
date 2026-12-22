const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const cards = document.querySelector("#cards");
const statusLine = document.querySelector("#status");
const statsLine = document.querySelector("#stats");
const countLine = document.querySelector("#count");
const genreSelect = document.querySelector("#genre");
const languageSelect = document.querySelector("#language");
const sortSelect = document.querySelector("#sort");
const onlyFavBox = document.querySelector("#only-fav");
const favCount = document.querySelector("#fav-count");
const surpriseButton = document.querySelector("#surprise");
const showAllButton = document.querySelector("#show-all");
const loadMoreButton = document.querySelector("#load-more");
const darkButton = document.querySelector("#dark-mode");
const topButton = document.querySelector("#to-top");

// ----- כל המידע שמשתנה -----
let shows = [];
let message = "";
let genre = "all";
let language = "all";
let sort = "default";
let onlyFav = false;
let limit = 50; // כמה כרטיסים מציגים
let surpriseId = null; // הסדרה שהוגרלה
let dark = localStorage.getItem("dark") !== "false";
let showTop = false; // האם להציג את כפתור החזרה למעלה
let query = ""; // מה חיפשו
let favorites = loadFavorites();
let lastIds = null; // הכרטיסים שכבר מוצגים
let lastQuery = "";
let requestNumber = 0; // כדי להתעלם מתשובה של חיפוש ישן

// אם המידע השמור פגום, מתחילים מרשימה ריקה
function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem("favorites"));
    if (!Array.isArray(saved)) return [];
    return saved.filter((show) => show && typeof show.id === "number" && show.name && Array.isArray(show.genres) && show.rating);
  } catch (error) {
    return [];
  }
}

// שמות עם גרשיים לא ישברו את ה-HTML
function safe(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function isFavorite(id) {
  return favorites.some((f) => f.id === id);
}

// מחזירה את הסדרות אחרי סינון ומיון
function getVisible() {
  const source = onlyFav ? favorites : shows;
  const visible = source.filter((show) =>
    (genre === "all" || show.genres.includes(genre)) &&
    (language === "all" || show.language === language)
  );

  if (sort === "rating") {
    visible.sort((a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0));
  }
  if (sort === "newest") {
    // סדרות שעוד לא שודרו, או בלי תאריך, בסוף
    const today = new Date().toISOString().slice(0, 10);
    const released = (show) => show.premiered && show.premiered <= today ? show.premiered : "";
    visible.sort((a, b) => released(b).localeCompare(released(a)));
  }
  return visible;
}

function cardHtml(show) {
  return `
    <article>
      <h2 translate="no">${safe(show.name)}</h2>
      ${show.image ? `<img src="${show.image.medium}" alt="${safe(show.name)}">` : "<p>No image</p>"}
      <p>Rating: ${show.rating.average ?? "N/A"}</p>
      <p>${show.genres.join(", ") || "No genre"}</p>
      <p>Year: ${show.premiered ? show.premiered.slice(0, 4) : "N/A"}</p>
      <details>
        <summary>📖 Summary</summary>
        <div>${show.summary ?? "No summary"}</div>
      </details>
      <button data-id="${show.id}" data-name="${safe(show.name)}"></button>
    </article>
  `;
}

// בונה את האפשרויות של select. הבחירה הנוכחית תמיד נשארת ברשימה
function options(values, selected) {
  if (selected !== "all") values = [...values, selected];
  const unique = [...new Set(values.filter(Boolean))].sort();
  return `<option value="all">All</option>` +
    unique.map((v) => `<option value="${v}">${v}</option>`).join("");
}

// הפונקציה היחידה שכותבת לדף
function render() {
  // מצב כהה וכפתורים
  document.body.classList.toggle("dark", dark);
  darkButton.textContent = dark ? "☀️ Light mode" : "🌙 Dark mode";
  topButton.hidden = !showTop;
  favCount.textContent = favorites.length;

  // רשימות הז'אנרים והשפות נבנות מהנתונים, בלי כפילויות
  const source = onlyFav ? favorites : shows;
  genreSelect.innerHTML = options(source.flatMap((show) => show.genres), genre);
  languageSelect.innerHTML = options(source.map((show) => show.language), language);

  // השדות מציגים את מה ששמור במשתנים
  languageSelect.value = language;
  genreSelect.value = genre;
  sortSelect.value = sort;
  onlyFavBox.checked = onlyFav;

  const visible = getVisible();
  const filtered = genre !== "all" || language !== "all";
  const empty = filtered ? "No shows match these filters. Set Genre and Language to All." : "No shows found";
  statusLine.textContent = message || (visible.length === 0 ? empty : "");

  // הסדרה עם הדירוג הכי גבוה
  const best = visible.reduce(
    (top, show) => (show.rating.average ?? 0) > (top?.rating.average ?? 0) ? show : top,
    null
  );
  statsLine.textContent = best ? `🏆 Top rated in these results: ${best.name} (${best.rating.average})` : (visible.length ? "🏆 No ratings for these shows" : "");

  // אם הוגרלה סדרה, מציגים רק אותה
  const picked = visible.filter((show) => show.id === surpriseId);
  const shown = picked.length ? picked : visible.slice(0, limit);

  countLine.textContent = visible.length ? `Showing ${shown.length} of ${visible.length} shows` : "";
  loadMoreButton.hidden = picked.length > 0 || visible.length <= limit;

  showAllButton.hidden = picked.length === 0;
  if (query !== lastQuery) {
    input.value = query;
    lastQuery = query;
  }

  // בונים את הכרטיסים מחדש רק אם הסדרות המוצגות השתנו
  const ids = shown.map((show) => show.id).join(",");
  if (ids !== lastIds) {
    cards.innerHTML = shown.map(cardHtml).join("");
    lastIds = ids;
  }

  // כפתורי המועדפים מתעדכנים בלי לבנות את הכרטיסים מחדש
  cards.querySelectorAll("button[data-id]").forEach((button) => {
    const saved = isFavorite(Number(button.dataset.id));
    button.textContent = saved ? "★ Remove" : "☆ Add";
    button.setAttribute("aria-label", `${saved ? "Remove" : "Add"} ${button.dataset.name} ${saved ? "from" : "to"} favorites`);
  });
}

// חוזרים לתצוגה רגילה אחרי שינוי בחיפוש או בסינון
function resetView() {
  limit = 50;
  surpriseId = null;
}

// מביא סדרות מהשרת
async function loadShows(search) {
  const myRequest = ++requestNumber;
  query = search.trim();
  shows = [];
  lastIds = null;
  genre = "all";
  language = "all";
  onlyFav = false;
  resetView();
  message = "Loading...";
  render();

  try {
    let found;
    if (query) {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      found = data.map((result) => result.show);
    } else {
      const pages = [0, 100, 200, 250, 300];
      const results = await Promise.all(pages.map(async (page) => {
        const res = await fetch(`https://api.tvmaze.com/shows?page=${page}`);
        if (!res.ok) throw new Error("Server error");
        return res.json();
      }));
      found = results.flat();
    }
    if (myRequest !== requestNumber) return; // כבר התחיל חיפוש חדש
    shows = found.filter((show) => !show.genres.includes("Adult"));
    message = "";
  } catch (error) {
    if (myRequest !== requestNumber) return;
    console.error(error);
    message = "Something went wrong, please try again";
  }
  render();
}

// ----- אירועים: משנים משתנה וקוראים ל-render -----
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const search = input.value.trim();
  // שומרים את החיפוש בכתובת, כדי שרענון, "אחורה" ושיתוף יעבדו
  history.pushState(null, "", search ? `?q=${encodeURIComponent(search)}` : location.pathname);
  loadShows(search);
});

// כשמוחקים את השם, חוזרים לכל הסדרות בלי ללחוץ Search
input.addEventListener("input", () => {
  if (input.value.trim() === "" && query !== "") {
    history.pushState(null, "", location.pathname);
    loadShows("");
  }
});

window.addEventListener("popstate", () => {
  loadShows(new URLSearchParams(location.search).get("q") ?? "");
});

genreSelect.addEventListener("change", () => {
  genre = genreSelect.value;
  resetView();
  render();
});

languageSelect.addEventListener("change", () => {
  language = languageSelect.value;
  resetView();
  render();
});

sortSelect.addEventListener("change", () => {
  sort = sortSelect.value;
  resetView();
  render();
});

onlyFavBox.addEventListener("change", () => {
  onlyFav = onlyFavBox.checked;
  resetView();
  render();
});

// הוספה והסרה ממועדפים
cards.addEventListener("click", (event) => {
  if (event.target.tagName !== "BUTTON") return;
  const id = Number(event.target.dataset.id);
  favorites = loadFavorites(); // אולי לשונית אחרת שינתה את הרשימה

  if (isFavorite(id)) {
    favorites = favorites.filter((f) => f.id !== id);
  } else {
    favorites.push(shows.find((show) => show.id === id));
  }
  localStorage.setItem("favorites", JSON.stringify(favorites));
  render();
});

// עדכון כשהמועדפים משתנים בלשונית אחרת
window.addEventListener("storage", () => {
  favorites = loadFavorites();
  render();
});

// הגרלת סדרה
surpriseButton.addEventListener("click", () => {
  const visible = getVisible();
  if (visible.length === 0) return;

  surpriseId = visible[Math.floor(Math.random() * visible.length)].id;
  render();
  cards.scrollIntoView({ behavior: "smooth" }); // כדי שיראו את הסדרה גם בטלפון
});

showAllButton.addEventListener("click", () => {
  surpriseId = null;
  render();
});

// עוד 50 כרטיסים
loadMoreButton.addEventListener("click", () => {
  limit += 50;
  surpriseId = null;
  render();
});

// מצב כהה, נשמר גם אחרי רענון
darkButton.addEventListener("click", () => {
  dark = !dark;
  localStorage.setItem("dark", dark);
  render();
});

// כפתור חזרה למעלה, מופיע רק אחרי גלילה
window.addEventListener("scroll", () => {
  showTop = window.scrollY > 300;
  render();
});

topButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

loadShows(new URLSearchParams(location.search).get("q") ?? "");
