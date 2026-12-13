import { fetchServices } from "./api.js";

const container = document.getElementById("services");

function createServiceCard(service) {
  const card = document.createElement("article");
  card.className = "card";

  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = service.name;

  const host = document.createElement("span");
  host.className = service.isLocal ? "card-host" : "card-host card-host-remote";
  host.textContent = `🖥️ ${service.host}`;

  const links = document.createElement("div");
  links.className = "card-links";

  const homeLink = document.createElement("a");
  homeLink.className = "btn btn-home";
  homeLink.href = service.localUrl;
  homeLink.target = "_blank";
  homeLink.rel = "noopener noreferrer";
  homeLink.textContent = "🏠 Вдома";

  const externalLink = document.createElement("a");
  externalLink.className = "btn btn-external";
  externalLink.href = service.externalUrl;
  externalLink.target = "_blank";
  externalLink.rel = "noopener noreferrer";
  externalLink.textContent = "🌍 Зовні";

  links.append(homeLink, externalLink);
  card.append(title, host, links);

  return card;
}

async function render() {
  try {
    const services = await fetchServices();

    container.innerHTML = "";

    if (services.length === 0) {
      container.innerHTML = '<p class="status">Сервіси не знайдено.</p>';
      return;
    }

    for (const service of services) {
      container.appendChild(createServiceCard(service));
    }
  } catch (err) {
    container.innerHTML = '<p class="status status-error">Помилка завантаження сервісів.</p>';
    console.error(err);
  }
}

render();
