---
layout: page
title: DesignWeaver
description: DesignWeaver turns details in a brief or an image into tags that novice designers can use in their next prompt.
img: assets/img/publication_preview/designweaver-teaser.svg
image_aspect: 16 / 9
importance: -4
category: research
venue: CHI 2025
year: 2025
role: First author
status: Published
github: https://github.com/slimykat/DesignWeaver
design_story_class: paper-story
hide_title: true
keywords: DesignWeaver, Design Weaver, GenAI, chair, AI design tool, product design, prompt engineering, design dimensions, novice designers, DALL-E, GPT-4, GPT-4o, GPT-4o-mini, design innovation, CHI 2025, CHI25, Sirui, Sirui Tao, Steven, Steven Dow
og_image: https://dylantao.github.io/assets/img/publication_preview/designweaver.png
og_image_width: 2294
og_image_height: 1298
citation_title: "DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design"
citation_authors:
  - "Tao, Sirui"
  - "Liang, Ivan"
  - "Peng, Cindy"
  - "Wang, Zhiqing"
  - "Palani, Srishti"
  - "Dow, Steven P."
citation_publication_date: "2025/04/26"
citation_conference_title: "Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems"
citation_firstpage: "1"
citation_lastpage: "26"
citation_publisher: ACM
citation_pdf_url: "https://dl.acm.org/doi/pdf/10.1145/3706598.3714211"
doi: "10.1145/3706598.3714211"
---

{% capture authors %}<a href="{{ '/' | relative_url }}">Sirui Tao</a>, <a href="https://www.linkedin.com/in/ivan-liang-537967155">Ivan Liang</a>, <a href="https://www.linkedin.com/in/cindy-peng-45a6131bb/">Cindy Peng</a>, <a href="https://www.zhiqingwang.me/">Zhiqing Wang</a>, <a href="https://srishtipalani.github.io/">Srishti Palani</a>, <a href="https://spdow.ucsd.edu">Steven P. Dow</a>{% endcapture %}
{% include publications/story_header.liquid byline=authors accent="static-mesh-gradient" lead="A chair’s shape can be easier to recognize than to name. We turned details from images into tags for the next prompt. Novices who used them explored a wider range of chairs." %}

<h2 id="when-to-cite-heading"><span id="dw-scaffold-title">Build a chair prompt</span></h2>
<p>Try a bamboo seat or a metal frame. Each tag edits the prompt, and some change the sketch.</p>

{% assign scaffold = site.data.designweaver_scaffold %}

<section class="dw-scaffold" data-dw-scaffold aria-labelledby="dw-scaffold-title">
  <div class="dw-scaffold__study">
    <div class="dw-scaffold__palette">
      {% for dimension in scaffold.dimensions %}
        <div class="dw-scaffold__row" role="group" aria-labelledby="dw-dimension-{{ forloop.index }}">
          <span class="dw-scaffold__dimension" id="dw-dimension-{{ forloop.index }}">{{ dimension.name }}</span>
          <div class="dw-scaffold__tags">
            {% for tag in dimension.tags %}
              <button
                type="button"
                class="dw-scaffold__tag"
                data-dw-tag
                data-dimension="{{ dimension.name }}"
                data-phrase="{{ tag.phrase }}"
                data-form="{{ tag.form }}"
                aria-pressed="{% if tag.selected %}true{% else %}false{% endif %}"
                disabled
              >
                {{ tag.label }}
              </button>
            {% endfor %}
          </div>
        </div>
      {% endfor %}
    </div>
    {% include figures/designweaver-chair.liquid %}
  </div>
  <figure class="dw-scaffold__prompt">
    <figcaption data-dw-prompt-label>DesignWeaver’s prompt for this selection</figcaption>
    <output data-dw-prompt aria-live="polite">{{ scaffold.session_prompt }}</output>
    <p class="dw-scaffold__count" data-dw-count>7 tags across 4 of 4 dimensions</p>
    <button type="button" class="dw-scaffold__reset" data-dw-reset hidden>Back to the study session</button>
  </figure>
  <p class="dw-scaffold__note">
    The starting prompt and tags come from the <a href="{{ '/assets/pdf/slides/[CHI25 Version] DesignWeaver.pdf' | relative_url }}#page=11">CHI 2025 talk</a>.
    DesignWeaver writes each prompt with a language model. This sketch uses a sentence template and generates no images.
  </p>
</section>
<script type="module" src="{{ '/assets/js/designweaver-scaffold.mjs' | relative_url | bust_file_cache }}"></script>

<h2 id="contributions-heading"><span id="results">What changed in the study?</span></h2>
<p>We asked 52 novices to design a chair. One group used DesignWeaver. The other typed prompts in a plain text box. How different were their prompts and the chairs they made?</p>
<table class="paper-results">
  <caption>Group averages for the chair design task</caption>
  <thead><tr><th scope="col">Measure</th><th scope="col">Text box</th><th scope="col">DesignWeaver</th></tr></thead>
  <tbody>
    <tr><th scope="row">Words per prompt</th><td>23.73</td><td>48.22</td></tr>
    <tr><th scope="row">Image similarity (CLIP)</th><td>0.903</td><td>0.863</td></tr>
    <tr><th scope="row">Novelty rated by experts</th><td>3.54</td><td>4.09</td></tr>
  </tbody>
</table>
<p>The prompts were about twice as long with DesignWeaver. The chairs looked less alike, reflected in the lower similarity score, and experts rated them as more novel.</p>
<p id="boundaries-heading"><strong id="conclusion">Did people get closer to the chair they had in mind?</strong> We found no significant difference in satisfaction, how closely the images matched expectations or how well the designs met the brief.</p>
<details class="paper-figures">
  <summary>Study figures and comparison</summary>
  <ul>
    <li><a href="{{ '/assets/img/project_pics/designweaver/finding_novelty_gallery_.jpg' | relative_url }}">The five chairs rated most novel in each group</a></li>
    <li><a href="{{ '/assets/img/project_pics/designweaver/finding_image_similarity_scores_distribution.jpg' | relative_url }}">Distribution of image similarity scores</a></li>
    <li><a href="{{ '/assets/img/project_pics/designweaver/finding_survey_average_ratings_comparison.jpg' | relative_url }}">Participants’ ratings of the tools</a></li>
    <li><a href="{{ '/design-lab/case-comparison/' | relative_url }}">Compare the two study interfaces</a></li>
  </ul>
</details>

<h2 id="how-it-works">From one image to the next</h2>
<p>DesignWeaver suggests tags from the brief and moodboard. The designer can edit them, add their own words and compare three images. If one chair has a backrest they like, they can ask for tags from that image and reuse them.</p>
<div class="paper-interface">
  {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/tool_design_all_features.jpg" width="10740" height="9142" title="DesignWeaver interface" alt="Design brief at left, editable prompt and tag palette in the middle, generated chairs and saved favorites at right" class="img-fluid rounded" %}
</div>
<details class="paper-figures">
  <summary id="implementation-details">Interface and implementation</summary>
  <p>We used GPT-4o to draft prompts, DALL·E 3 to generate images and GPT-4o-mini to suggest tags from the results.</p>
  <ul>
    <li><a href="{{ '/assets/img/publication_preview/designweaver.png' | relative_url }}">Original overview figure</a></li>
    <li><a href="{{ '/design-lab/case-process/' | relative_url }}">How we designed the interface</a></li>
    <li><a href="{{ '/assets/img/project_pics/designweaver/tool_design_system_diagram.jpg' | relative_url }}">System diagram</a></li>
    <li><a href="{{ '/assets/img/project_pics/designweaver/user_study_workflow.jpg' | relative_url }}">Study procedure</a></li>
    <li><a href="{{ '/assets/img/project_pics/designweaver/user_study_baseline.jpg' | relative_url }}">Baseline interface</a></li>
  </ul>
</details>

{% include publications/story_cite.liquid %}
