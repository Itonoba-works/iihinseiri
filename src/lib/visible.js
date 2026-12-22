/* 一時的に「非表示」にする業者の仕組み。
   companies.json の業者に "hidden": true を付けると、その業者を
   ・個別ページ（/reviews/{id}）を作らない
   ・TOP・フッター・サイドバー・ランキング・比較表・検索・サイトマップなどから外す
   ・本文中の /reviews/{id} へのリンクを外して文字だけにする（src/middleware.js）
   戻すときは "hidden": true を消すだけ。本文のHTMLは触らない。
   ※アフィリエイトのURL解決（src/lib/aff.js・AffLink）は全社のまま読む。 */
import allCompanies from '../data/companies.json';
import allPages from '../data/pages.json';

export const hiddenIds = new Set(allCompanies.filter((c) => c.hidden).map((c) => c.id));
export const companies = allCompanies.filter((c) => !c.hidden);
export const pages = allPages.filter((p) => !(p.type === 'review' && hiddenIds.has(p.slug)));
