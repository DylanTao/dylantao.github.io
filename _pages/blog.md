---
layout: default
permalink: /blog/
title: blog
nav: true
nav_order: 3
panel_wide: true
pagination:
  enabled: true
  collection: posts
  permalink: /page/:num/
  per_page: 5
  sort_field: date
  sort_reverse: true
  trail:
    before: 1 # The number of links before the current page
    after: 3 # The number of links after the current page
---

<div class="post blog-index">
<script>
  // The blog's two layouts (2026-10-18): the list stays the default; a visitor who picked the cards gets them
  // again, set before the first paint so the list never flashes. assets/js/blog-layout.mjs runs the toggle.
  try {
    if (window.localStorage.getItem('blog:layout') === 'cards') document.documentElement.setAttribute('data-blog-layout', 'cards');
  } catch (error) {}
</script>

{% assign blog_name_size = site.blog_name | size %}
{% assign blog_description_size = site.blog_description | size %}
{% assign active_posts = site.posts | where_exp: 'post', 'post.published != false and post.date <= site.time' %}
{% assign all_active_tags = '' | split: '' %}
{% assign all_active_categories = '' | split: '' %}

{% for post in active_posts %}
{% if post.tags %}
{% assign all_active_tags = all_active_tags | concat: post.tags %}
{% endif %}
{% if post.categories %}
{% assign all_active_categories = all_active_categories | concat: post.categories %}
{% endif %}
{% endfor %}

{% assign unique_active_tags = all_active_tags | uniq %}
{% assign ranked_tag_entries = '' | split: '' %}

{% for tag in unique_active_tags %}
{% assign tag_count = 0 %}
{% assign latest_tag_date = '00000000' %}

{% for post in active_posts %}
{% if post.tags and post.tags contains tag %}
{% assign tag_count = tag_count | plus: 1 %}
{% assign post_date_key = post.date | date: '%Y%m%d' %}
{% if post_date_key > latest_tag_date %}
{% assign latest_tag_date = post_date_key %}
{% endif %}
{% endif %}
{% endfor %}

{% if tag_count > 0 %}
{% assign inverse_tag_count = 9999 | minus: tag_count %}
{% assign inverse_tag_date = 99999999 | minus: latest_tag_date %}
{% capture padded_inverse_tag_count %}0000{{ inverse_tag_count }}{% endcapture %}
{% capture padded_inverse_tag_date %}00000000{{ inverse_tag_date }}{% endcapture %}
{% capture rank_entry %}{{ padded_inverse_tag_count | slice: -4, 4 }}::{{ padded_inverse_tag_date | slice: -8, 8 }}::{{ tag }}{% endcapture %}
{% assign ranked_tag_entries = ranked_tag_entries | push: rank_entry %}
{% endif %}
{% endfor %}

{% assign ranked_tag_entries = ranked_tag_entries | sort %}
{% assign display_tags_limit = site.display_tags_limit | default: 5 %}
{% assign featured_tags = '' | split: '' %}

{% for rank_entry in ranked_tag_entries limit: display_tags_limit %}
{% assign rank_parts = rank_entry | split: '::' %}
{% assign featured_tags = featured_tags | push: rank_parts[2] %}
{% endfor %}

{% assign unique_active_categories = all_active_categories | uniq %}
{% assign ranked_category_entries = '' | split: '' %}

{% for category in unique_active_categories %}
{% assign category_count = 0 %}
{% assign latest_category_date = '00000000' %}

{% for post in active_posts %}
{% if post.categories and post.categories contains category %}
{% assign category_count = category_count | plus: 1 %}
{% assign post_date_key = post.date | date: '%Y%m%d' %}
{% if post_date_key > latest_category_date %}
{% assign latest_category_date = post_date_key %}
{% endif %}
{% endif %}
{% endfor %}

{% if category_count > 0 %}
{% assign inverse_category_count = 9999 | minus: category_count %}
{% assign inverse_category_date = 99999999 | minus: latest_category_date %}
{% capture padded_inverse_category_count %}0000{{ inverse_category_count }}{% endcapture %}
{% capture padded_inverse_category_date %}00000000{{ inverse_category_date }}{% endcapture %}
{% capture rank_entry %}{{ padded_inverse_category_count | slice: -4, 4 }}::{{ padded_inverse_category_date | slice: -8, 8 }}::{{ category }}{% endcapture %}
{% assign ranked_category_entries = ranked_category_entries | push: rank_entry %}
{% endif %}
{% endfor %}

{% assign ranked_category_entries = ranked_category_entries | sort %}
{% assign display_categories_limit = site.display_categories_limit | default: 2 %}
{% assign featured_categories = '' | split: '' %}

{% for rank_entry in ranked_category_entries limit: display_categories_limit %}
{% assign rank_parts = rank_entry | split: '::' %}
{% assign featured_categories = featured_categories | push: rank_parts[2] %}
{% endfor %}
{% assign deduped_featured_tags = '' | split: '' %}

{% for tag in featured_tags %}
{% unless featured_categories contains tag %}
{% assign deduped_featured_tags = deduped_featured_tags | push: tag %}
{% endunless %}
{% endfor %}

{% assign featured_tags = deduped_featured_tags %}

{% if blog_name_size > 0 or blog_description_size > 0 %}

  <div class="header-bar">
    <h1 class="blog-secret-title">
      {{ site.blog_name }}
      <button
        id="sirui-secret-dog"
        class="sirui-secret-dog"
        type="button"
        aria-label="unlock sirui's secrets"
        aria-haspopup="dialog"
        aria-expanded="false"
        aria-controls="sirui-secret-dialog"
        data-secret-url="{{ '/blog/2026/sirui-research-thoughts/' | relative_url }}"
      >
        {% comment %} Drawn about 50 px wide: the 480 px copy the build makes (40 KB) stands in for the 1.7 MB original. {% endcomment %}
        <img
          src="{% include responsive_variant.liquid path='/assets/img/meme_dog.png' width=480 %}"
          data-original-src="{{ '/assets/img/meme_dog.png' | relative_url }}"
          alt=""
          width="480"
          height="480"
          decoding="async"
          onerror="this.onerror=null; this.src=this.dataset.originalSrc;"
        >
      </button>
      <span class="sirui-secret-origin" data-sirui-secret-origin hidden>
        {% include widget_origin_link.liquid href="/projects/dogtor-portal/" label="Read how this portal began" %}
      </span>
    </h1>
    <h2>{{ site.blog_description }}</h2>
  </div>

  <div id="sirui-secret-dialog" class="sirui-secret-dialog" hidden>
    <div class="sirui-secret-panel" role="dialog" aria-modal="true" aria-labelledby="sirui-secret-title">
      <button id="sirui-secret-close" class="sirui-secret-close" type="button" aria-label="close">&times;</button>
      <h3 id="sirui-secret-title">fruit checkpoint</h3>
      <form id="sirui-secret-form" class="sirui-secret-form" aria-describedby="sirui-secret-prompt sirui-secret-status">
        <p id="sirui-secret-prompt" class="sirui-secret-prompt">what's a fruit Sirui likes?</p>
        <div class="sirui-secret-fruit-grid" role="group" aria-label="fruit choices">
          <button class="sirui-secret-fruit" type="submit" name="fruit" value="mango" data-sirui-fruit="mango">
            <span class="sirui-secret-fruit-visual" data-sirui-fruit-art="mango" aria-hidden="true"></span>
            <span class="sirui-secret-fruit-label">mango</span>
          </button>
          <button class="sirui-secret-fruit" type="submit" name="fruit" value="orange" data-sirui-fruit="orange">
            <span class="sirui-secret-fruit-visual" data-sirui-fruit-art="orange" aria-hidden="true"></span>
            <span class="sirui-secret-fruit-label">orange</span>
          </button>
          <button class="sirui-secret-fruit" type="submit" name="fruit" value="strawberry" data-sirui-fruit="strawberry">
            <span class="sirui-secret-fruit-visual" data-sirui-fruit-art="strawberry" aria-hidden="true"></span>
            <span class="sirui-secret-fruit-label">strawberry</span>
          </button>
          <button class="sirui-secret-fruit" type="submit" name="fruit" value="banana" data-sirui-fruit="banana">
            <span class="sirui-secret-fruit-visual" data-sirui-fruit-art="banana" aria-hidden="true"></span>
            <span class="sirui-secret-fruit-label">banana</span>
          </button>
        </div>
        <p id="sirui-secret-status" class="sirui-secret-status" aria-live="polite"></p>
      </form>
    </div>
  </div>

{% endif %}

<div class="blog-browse-row">
{% if featured_tags.size > 0 or featured_categories.size > 0 %}

  <nav class="tag-category-list" aria-label="Blog topics">
    <p class="blog-section-label">Browse notes</p>
    <ul class="p-0 m-0">
      {% for tag in featured_tags %}
        <li>
          {% include icon.liquid name='hash' %} <a href="{{ tag | slugify | prepend: '/blog/tag/' | relative_url }}">{{ tag }}</a>
        </li>
      {% endfor %}
      {% for category in featured_categories %}
        <li>
          {% include icon.liquid name='tag' %} <a href="{{ category | slugify | prepend: '/blog/category/' | relative_url }}">{{ category }}</a>
        </li>
      {% endfor %}
    </ul>
  </nav>
  {% endif %}

<div class="blog-view-bar">
  <p class="blog-section-label" id="blog-layout-label">View</p>
  <div class="blog-layout-toggle" role="radiogroup" aria-labelledby="blog-layout-label" data-blog-layout-toggle>
    <span class="blog-layout-liquid" aria-hidden="true">
      <span class="blog-layout-blob" data-blog-blob="rest"></span>
      <span class="blog-layout-blob" data-blog-blob="travel"></span>
    </span>
    <span class="blog-layout-lens" aria-hidden="true"></span>
    <button type="button" role="radio" aria-checked="true" data-blog-layout="list" aria-label="List" title="List">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M9 6.5h11M9 12h11M9 17.5h11" />
        <circle cx="4.6" cy="6.5" r="1.15" />
        <circle cx="4.6" cy="12" r="1.15" />
        <circle cx="4.6" cy="17.5" r="1.15" />
      </svg>
    </button>
    <button type="button" role="radio" aria-checked="false" data-blog-layout="cards" aria-label="Cards" title="Cards">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.8" />
        <rect x="13" y="3.5" width="7.5" height="7.5" rx="1.8" />
        <rect x="3.5" y="13" width="7.5" height="7.5" rx="1.8" />
        <rect x="13" y="13" width="7.5" height="7.5" rx="1.8" />
      </svg>
    </button>
  </div>
</div>
</div>

<div class="blog-list-view" data-blog-view="list">

{% assign featured_posts_string = active_posts | where: "featured", "true" %}
{% assign featured_posts_boolean = active_posts | where: "featured", true %}
{% assign featured_posts = featured_posts_string | concat: featured_posts_boolean | uniq %}
{% assign show_featured_posts = true %}
{% if paginator and paginator.page > 1 %}
{% assign show_featured_posts = false %}
{% endif %}
{% if featured_posts.size > 0 and show_featured_posts %}

  <section class="featured-posts" aria-labelledby="blog-pinned-title">
    <div class="blog-section-label" id="blog-pinned-title">Pinned notes</div>
    <div class="blog-pinned-grid{% if featured_posts.size == 1 %} blog-pinned-grid-single{% endif %}">
      {% for start_post in featured_posts limit: 3 %}
        {% capture start_read_time %}{% include read_time.liquid post=start_post %}{% endcapture %}
        {% assign start_read_time = start_read_time | strip %}

        <a class="blog-pinned-card blog-start-link" href="{{ start_post.url | relative_url }}" data-entry>
          <span class="blog-start-kicker">Start here</span>
          <span class="blog-start-body">
            <strong data-entry-title>{{ start_post.title }}</strong>
            <span>{{ start_post.description }}</span>
          </span>
          <span class="blog-start-meta">
            <span>{{ start_read_time }} min read</span>
            <span class="js-blog-read-count-wrap" hidden>
              <span aria-hidden="true">&middot;</span>
              <span class="blog-read-count js-blog-read-count" data-blog-read-url="{{ start_post.url | absolute_url }}" data-blog-read-mode="display" hidden></span>
            </span>
            {% include icon.liquid name='arrow-right' class='site-icon--forward' %}
          </span>
        </a>
      {% endfor %}
    </div>

  </section>
{% endif %}

  <ul class="post-list">

    {% if page.pagination.enabled %}
      {% assign postlist = paginator.posts %}
    {% else %}
      {% assign postlist = site.posts %}
    {% endif %}

    {% for post in postlist %}

    {% capture read_time %}{% include read_time.liquid post=post %}{% endcapture %}
    {% assign read_time = read_time | strip %}
    {% assign year = post.date | date: "%Y" %}
    {% assign display_tags = '' | split: '' %}
    {% if post.tags %}
      {% for tag in post.tags %}
        {% unless post.categories and post.categories contains tag %}
          {% assign display_tags = display_tags | push: tag %}
        {% endunless %}
      {% endfor %}
    {% endif %}
    {% assign tags = display_tags | join: "" %}
    {% assign categories = post.categories | join: "" %}
    {% assign is_featured_post = false %}
    {% if post.featured == true or post.featured == "true" %}
      {% assign is_featured_post = true %}
    {% endif %}

    <li class="post-row{% if post.thumbnail %} post-row--with-thumbnail{% endif %}" data-entry>
      <p class="post-meta">
        {% if is_featured_post %}
          <span class="blog-pinned-chip">Pinned</span>
        {% endif %}
        <time class="post-row-date" datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: '%B %d, %Y' }}</time>
        <span class="post-row-dot" aria-hidden="true">&middot;</span>
        <span class="post-row-read-time">{{ read_time }} min read</span>
        <span class="js-blog-read-count-wrap" hidden>
          <span class="post-row-dot" aria-hidden="true">&middot;</span>
          <span class="blog-read-count js-blog-read-count" data-blog-read-url="{{ post.url | absolute_url }}" data-blog-read-mode="display" hidden></span>
        </span>
        {% if post.external_source %}
          <span class="post-row-dot" aria-hidden="true">&middot;</span>
          <span>{{ post.external_source }}</span>
        {% endif %}
        {% assign row_series = null %}
        {% for series in site.data.blog_series %}
          {% if series.posts contains post.slug %}
            {% assign row_series = series %}
          {% endif %}
        {% endfor %}
        {% if row_series %}
          {% assign row_series_size = row_series.posts | size %}
          {% comment %} A series is read oldest first: this note's place is one after every earlier note in it. {% endcomment %}
          {% assign row_series_index = 1 %}
          {% for other in site.posts %}
            {% if row_series.posts contains other.slug and other.date < post.date %}
              {% assign row_series_index = row_series_index | plus: 1 %}
            {% endif %}
          {% endfor %}
          <span class="post-row-dot" aria-hidden="true">&middot;</span>
          <span class="post-row-series">{{ row_series.title }}, {{ row_series_index }} of {{ row_series_size }}</span>
        {% endif %}
      </p>
      <h3>
        {% if post.redirect == blank %}
          <a class="post-title" href="{{ post.url | relative_url }}" data-entry-title>{{ post.title }}</a>
        {% elsif post.redirect contains '://' %}
          <a class="post-title" href="{{ post.redirect }}" target="_blank">{{ post.title }}</a>
          <svg width="2rem" height="2rem" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
            <path d="M17 13.5v6H5v-12h6m3-3h6v6m0-6-9 9" class="icon_svg-stroke" stroke="#999" stroke-width="1.5" fill="none" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        {% else %}
          <a class="post-title" href="{{ post.redirect | relative_url }}">{{ post.title }}</a>
        {% endif %}
      </h3>
      <p class="post-row-description">{{ post.description }}</p>
      <div class="post-tags" role="group" aria-label="Post topics">
        <a href="{{ year | prepend: '/blog/' | relative_url }}">
          {% include icon.liquid name='calendar' %} {{ year }} </a>

          {% if tags != "" %}
            {% for tag in display_tags limit: 3 %}
            <a href="{{ tag | slugify | prepend: '/blog/tag/' | relative_url }}">
              {% include icon.liquid name='hash' %} {{ tag }}</a>
            {% endfor %}
          {% endif %}

          {% if categories != "" %}
            {% for category in post.categories limit: 1 %}
            <a href="{{ category | slugify | prepend: '/blog/category/' | relative_url }}">
              {% include icon.liquid name='tag' %} {{ category }}</a>
            {% endfor %}
          {% endif %}
    </div>
      {% if post.thumbnail %}
        <div class="post-row-media" data-entry-media>
          {% assign thumbnail_alt = post.thumbnail_alt | default: post.title %}
          {% include figure.liquid path=post.thumbnail class="card-img blog-post-thumbnail" alt=thumbnail_alt sizes="(min-width: 768px) 160px, 90vw" %}
        </div>
      {% endif %}
    </li>

    {% endfor %}

  </ul>

{% if page.pagination.enabled %}
{% include pagination.liquid %}
{% endif %}

</div>

<div class="blog-cards-view" data-blog-view="cards">
  {% include blog_cards.liquid posts=active_posts categories=ranked_category_entries %}
</div>
<span id="entry-ready" hidden></span>

</div>
