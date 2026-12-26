import { ArrowDown, ArrowRight, ArrowUpRight, Phone, Plus } from "lucide-react";
import { contacts, prices, whatsappLink } from "./data/content";
import { guides, type GuideArticle } from "./data/guides";

const groups = [...new Set(guides.map(({ group }) => group))];
const groupId = (group: string) => `section-${groups.indexOf(group) + 1}`;
const articlePath = ({ slug }: GuideArticle) => `/guide/${slug}/`;

function GuidePhoto({ photo, alt, cover = false }: Pick<GuideArticle, "photo" | "alt"> & { cover?: boolean }) {
  const path = `/images/${photo}`;
  return (
    <picture className="guide-photo">
      <source srcSet={`${path}.webp`} type="image/webp" />
      <img src={`${path}.jpg`} alt={alt} loading={cover ? "eager" : "lazy"}
        fetchPriority={cover ? "high" : "auto"} decoding="async" />
    </picture>
  );
}

function GuideLinks({ articles }: { articles: GuideArticle[] }) {
  return (
    <ul className="guide-links">
      {articles.map((item) => (
        <li key={item.slug}>
          <a href={articlePath(item)}>
            <GuidePhoto photo={item.photo} alt={item.alt} />
            <h3>{item.title}</h3>
            <ArrowRight size={20} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function Index() {
  return (
    <>
      <div className="guide-cover">
        <GuidePhoto photo="fiagdon-summer" alt="Солнечная долина Фиагдона со стороны Цмити" cover />
        <div className="wrap">
          <h1>Путеводитель по Осетии</h1>
          <p>Как выбрать рейсы, сколько оставить на горы и где по пути попробовать пирог со свекольными листьями.</p>
        </div>
      </div>
      <nav className="guide-index wrap" aria-label="Разделы путеводителя">
        {groups.map((group) => (
          <a key={group} href={`#${groupId(group)}`}>
            {group} <ArrowDown size={16} aria-hidden="true" />
          </a>
        ))}
      </nav>
      <div className="wrap">
        {groups.map((group) => (
          <section className="guide-section" key={group} aria-labelledby={groupId(group)}>
            <h2 id={groupId(group)}>{group}</h2>
            <GuideLinks articles={guides.filter((item) => item.group === group)} />
          </section>
        ))}
      </div>
    </>
  );
}

const tripPrice = (guide: GuideArticle) => prices.items[{ half: 0, day: 1, custom: 2 }[guide.cost]];

function Booking({ guide }: { guide: GuideArticle }) {
  const [label, amount] = tripPrice(guide);
  return (
    <aside id="booking" className="guide-booking" aria-label="Стоимость и связь с Эльбрусом">
      <p className="eyebrow">{label}</p>
      <strong data-qa-atomic="amount">{amount}</strong>
      <p>За машину для компании до 4 гостей</p>
      <div className="guide-terms">
        <p>{prices.included} {prices.extra}</p>
        <p>Цену согласуем до выезда. {prices.note}</p>
      </div>
      <a className="button button--green" href={whatsappLink(guide.message)}>
        Написать в WhatsApp <ArrowUpRight size={18} aria-hidden="true" />
      </a>
      <div className="guide-direct">
        <a href={contacts.telegramHref}>Telegram</a>
        <a href={contacts.phoneHref}>{contacts.phoneLabel}</a>
      </div>
    </aside>
  );
}

function Article({ guide }: { guide: GuideArticle }) {
  const related = guide.related.flatMap((slug) => guides.filter((item) => item.slug === slug));
  return (
    <div className="wrap">
      <article>
        <nav className="guide-crumbs" aria-label="Путь к статье">
          <a href="/">Главная</a>
          <span aria-hidden="true">/</span>
          <a href="/guide/">Путеводитель</a>
          <span aria-hidden="true">/</span>
          <a href={`/guide/#${groupId(guide.group)}`}>{guide.group}</a>
        </nav>
        <header className="guide-intro">
          <div>
            <h1>{guide.title}</h1>
            <p>{guide.summary}</p>
            <a className="guide-price-link text-link" href="#booking">
              {guide.cost === "custom" ? "Стоимость и контакты" : (
                <span><span data-qa-atomic="amount">{tripPrice(guide)[1]}</span> за машину на {guide.cost === "half" ? "полдня" : "день"}</span>
              )}
              <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
          <GuidePhoto photo={guide.photo} alt={guide.alt} cover />
        </header>
        <div className="guide-layout">
          <div className="guide-copy">
            {guide.sections.map(([heading, body]) => (
              <section key={heading}>
                <h2>{heading}</h2>
                <p>{body.split(/(\d[\d ]*(?:–[\d ]+)? ₽)/).map((part, i) =>
                  i % 2 ? <span data-qa-atomic="amount" key={i}>{part}</span> : part
                )}</p>
              </section>
            ))}
            {guide.source && (
              <a className="guide-source" href={guide.source[1]} target="_blank" rel="noopener noreferrer">
                {guide.source[0]} <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
            <section id="questions" className="guide-questions">
              <h2>Перед поездкой</h2>
              {guide.faq.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question} <Plus size={19} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </section>
          </div>
          <Booking guide={guide} />
        </div>
      </article>
      <section className="guide-section guide-related">
        <h2>Читайте также</h2>
        <GuideLinks articles={related} />
        <a className="text-link" href="/guide/">
          Весь путеводитель <ArrowRight size={18} aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}

export function Guide({ guide }: { guide?: GuideArticle }) {
  const whatsapp = guide ? whatsappLink(guide.message) : contacts.whatsappHref;
  return (
    <div className="guide">
      <a className="skip-link" href="#main">Перейти к содержанию</a>
      <header className="guide-header wrap">
        <a className="brand" href="/" aria-label="alania.fun — на главную">
          <span className="brand__name">alania<span>.fun</span></span>
          <span className="brand__caption">Северная Осетия</span>
        </a>
        <nav aria-label="Поездки из Владикавказа">
          <a href="/#trips">Маршруты</a>
          <a href="/#prices">Стоимость</a>
          <a href="/#contacts">Контакты</a>
        </nav>
        <a className="header-phone" href={contacts.phoneHref}>
          <Phone size={16} aria-hidden="true" />{contacts.phoneLabel}
        </a>
        <a className="button button--green" href={whatsapp}>
          WhatsApp <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </header>
      <main id="main">
        {guide ? <Article guide={guide} /> : <Index />}
      </main>
      <footer>
        <div className="guide-bottom wrap">
          <div>
            <h2>Поедем в горы?</h2>
            <p>Напишите Эльбрусу, когда приезжаете и сколько вас. Он предложит маршрут или встретит в аэропорту.</p>
          </div>
          <div>
            <a className="button button--light" href={whatsapp}>
              Написать в WhatsApp <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            <div className="guide-direct">
              <a href={contacts.telegramHref}>Telegram</a>
              <a href={contacts.phoneHref}>{contacts.phoneLabel}</a>
            </div>
          </div>
        </div>
        <div className="guide-footlinks wrap">
          <a href="/">На главную</a>
          <a href="/#contacts">Оставить заявку</a>
          <a href="https://github.com/ogelslamovuk/alania.fun/blob/master/image-credits.md" target="_blank" rel="noopener noreferrer">
            Фотографии и авторы <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
