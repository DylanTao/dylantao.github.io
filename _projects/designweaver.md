---
layout: page
title: DesignWeaver
description: A prompt-design workspace that surfaces visual dimensions so novices can make more deliberate product concepts.
img: assets/img/publication_preview/designweaver-teaser.svg
image_aspect: 16 / 9
importance: -4
category: research
venue: CHI 2025
year: 2025
role: First author
status: Published
github: https://github.com/slimykat/DesignWeaver
related_publications: true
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
cinematic: true
---

<section class="project-case-hero designweaver-case case-scroll-hero" data-paper-static-accent="static-mesh-gradient" data-case-scroll>
  <div class="project-case-copy">
    <p class="project-case-kicker">CHI 2025 · First author</p>
    <h1>DesignWeaver</h1>
    <p class="project-case-lede">
      A chair’s shape can be easier to recognize than to name. We turned details from generated images into tags for the next prompt. In our study, novices who used DesignWeaver explored a wider range of chair designs.
    </p>
    <div class="project-case-facts">
      <span data-count-up>52-participant study</span>
      <span>Prompt scaffolding</span>
      <span>Text-to-image product design</span>
    </div>
    <div class="project-case-actions">
      <a href="https://arxiv.org/pdf/2502.09867" target="_blank" rel="noopener noreferrer">Paper</a>
      <a href="https://youtu.be/Qs_0yOHOYtI" target="_blank" rel="noopener noreferrer">Talk</a>
      <a href="https://github.com/slimykat/DesignWeaver" target="_blank" rel="noopener noreferrer">Code</a>
      <a href="{{ '/assets/pdf/slides/[CHI25 Version] DesignWeaver.pdf' | relative_url }}" target="_blank" rel="noopener noreferrer">Slides</a>
    </div>
    <p class="case-scroll-hint" aria-hidden="true">Scroll to read it in three steps<span class="case-scroll-hint-arrow">↓</span></p>
  </div>
  <div class="project-case-media case-scroll-stage research-figure-stage" data-case-stage>
    <figure class="case-stage-figure">
      {% include figures/designweaver-teaser.svg %}
      <span class="case-stage-lens" data-case-lens-box aria-hidden="true"></span>
    </figure>
    <p class="case-stage-caption" data-case-caption-out>One screen in three parts: the design brief on the left, the tag-based prompt box in the middle, and the image gallery on the right.</p>
    <a class="research-lens__open" href="{{ '/assets/img/publication_preview/designweaver.png' | relative_url }}">Open original figure ↗</a>
  </div>
  <div class="case-scroll-steps" aria-label="DesignWeaver in three steps">
    <div class="case-step" data-case-step data-case-lens="0.5 2 21 82" data-case-caption="The brief arrives as a document. DesignWeaver reads it and proposes the first design dimensions before anyone types a prompt.">
      <p class="project-case-kicker">Question</p>
      <p class="case-step-title">How can an interface help novices see the design dimensions hidden inside prompts and generated images?</p>
      <p>Novices know what they like when they see it, but a blank prompt box asks them to name it first. The study began from that gap.</p>
    </div>
    <div class="case-step" data-case-step data-case-lens="20.5 4 38.8 80" data-case-caption="Each tag is a dimension such as style, material, or form. Clicking tags builds a fuller prompt than most novices write on their own.">
      <p class="project-case-kicker">Contribution</p>
      <p class="case-step-title">A detail you like in one image can become a tag in your next prompt.</p>
      <p>DesignWeaver suggests tags from the brief, uploaded images and generated designs. You can keep, edit or drop a tag as you go.</p>
    </div>
    <div class="case-step" data-case-step data-case-lens="59.5 4 40 80" data-case-caption="Three renders per prompt sit side by side. Info buttons pull new tags out of each image, and favorites hold the strongest directions.">
      <p class="project-case-kicker">Evidence</p>
      <p class="case-step-title">Novices explored a wider range of chair designs with DesignWeaver.</p>
      <p>In our controlled study of 52 novices, participants using DesignWeaver wrote longer, more specific prompts. Experts rated their chairs as more novel than those made with the baseline tool.</p>
    </div>
  </div>
</section>

<p>For a closer look, <a href="{{ '/design-lab/case-process/' | relative_url }}">explore the interface decisions</a> or <a href="{{ '/design-lab/case-comparison/' | relative_url }}">compare the study interfaces and results</a>.</p>

<div class="project-author-strip" aria-label="DesignWeaver authors">
  <a href="https://dylantao.github.io/">Sirui Tao</a>
  <a href="https://www.linkedin.com/in/ivan-liang-537967155">Ivan Liang</a>
  <a href="https://www.linkedin.com/in/cindy-peng-45a6131bb/">Cindy Peng</a>
  <a href="https://www.zhiqingwang.me/">Zhiqing Wang</a>
  <a href="https://srishtipalani.github.io/">Srishti Palani</a>
  <a href="https://spdow.ucsd.edu">Steven P. Dow</a>
</div>

## What is DesignWeaver?

**DesignWeaver** is an interface for making prompt decisions visible. Instead of asking novices to invent the right design vocabulary from a blank text box, it surfaces dimensions such as style, material, ergonomics, and form from briefs, images, and generated concepts. In a controlled study (n = 52), participants wrote more nuanced prompts and produced more diverse, novel designs than with a standard text-only interface _{% cite tao2024designweaver %}_.

{% assign scaffold = site.data.designweaver_scaffold %}

<section class="dw-scaffold" data-dw-scaffold aria-labelledby="dw-scaffold-title">
  <div class="dw-scaffold__head">
    <p class="project-case-kicker">Try it</p>
    <h3 id="dw-scaffold-title">Build a prompt from dimensions.</h3>
    <p>Choose a bamboo seat or add a second color. Every tag edits the prompt. Some also change the sketch.</p>
  </div>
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
    The tags and starting prompt come from a study session in the <a href="{{ '/assets/pdf/slides/[CHI25 Version] DesignWeaver.pdf' | relative_url }}#page=11">CHI 2025 talk</a>.
    DesignWeaver writes each prompt with a language model. This example uses a fixed sentence and an original illustration. It sends nothing and generates no images.
  </p>
</section>
<script type="module" src="{{ '/assets/js/designweaver-scaffold.mjs' | relative_url | bust_file_cache }}"></script>

<section class="artifact-spread" aria-labelledby="designweaver-interface-decision">
  <div class="artifact-spread__artifact">
    {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/DesignWeaver_teaser.jpg" width="15360" height="7732" title="DesignWeaver_teaser" alt="DesignWeaver interface overview showing a prompt box, dimension palette, image gallery, and favorite folder" class="img-fluid rounded" %}
    <p class="caption">Figure 1. The interface brings together (A) a prompt box, (B) a dimension palette, (C) an image gallery, and (D) a favorite folder.</p>
  </div>
  <aside class="artifact-spread__notes">
    <p class="project-case-kicker">A decision in the interface</p>
    <h3 id="designweaver-interface-decision">Put the vocabulary next to the image.</h3>
    <dl>
      <dt>Start with something concrete</dt>
      <dd>The brief and moodboard supply the first dimensions. A novice can select a tag before having to name every quality of a chair.</dd>
      <dt>Keep the choice editable</dt>
      <dd>Tags build the prompt, but designers can add or remove dimensions and write their own text.</dd>
      <dt>Let the next image teach a word</dt>
      <dd>Info buttons extract tags from generated images. A useful quality in one result can become a deliberate choice in the next prompt.</dd>
    </dl>
  </aside>
</section>

## How it works

1. **Upload Design Brief**  
   Client persona, requirements, and moodboard go in; the system extracts three initial dimensions.
2. **Build AI Prompt**  
   Designers click tags or type text, then the prompt is formatted into a more complete design request.
3. **Generate And Inspect Designs**
   Designers compare three rendered images and use Info to surface new tags from the outputs.
4. **Iterate And Refine**
   Designers add or remove dimensions, regenerate, and collect favorites for side-by-side comparison.

<div class="row">
    <div class="col-sm mt-3 mt-md-0">
        {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/tool_design_system_diagram.jpg" width="7822" height="5801" title="tool_design_system_diagram" alt="System diagram showing how DesignWeaver ingests design documents, recommends dimensions, generates images, and supports iteration" class="img-fluid rounded z-depth-1" %}
    </div>
</div>
<div class="caption">
    Figure 2: Overview of the iterative design process using DesignWeaver. The process involves four main stages: (1) Ingest the design document to extract initial dimensions and tags, (2) Refine and recommend dimensions to generate prompts, (3) Use prompts to render and refine images, and (4) Iterate based on new dimensions and tags inspired by the generated images.
</div>

## Key features

1. **Dimension Palette**
   - Extracts dimensions (style, color, form) from an uploaded brief
   - Lets users toggle tags (e.g., "minimalist," "sustainable") to build prompts

2. **Interactive Prompt Box**
   - Turns the selected tags and the designer’s notes into a complete prompt

3. **Image Gallery & Feedback**
   - Generates three DALL-E 3 images per prompt
   - Info buttons surface new tags from generated images via GPT-4o-mini
   - Favorites support side-by-side comparison

<div class="row">
    <div class="col-sm mt-3 mt-md-0">
        {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/tool_design_all_features.jpg" width="10740" height="9142" title="tool_design_all_features" alt="Full DesignWeaver interface with the design document, prompt box, dimension palette, image panel, and favorite selection tools" class="img-fluid rounded z-depth-1" %}
    </div>
</div>
<div class="caption">
    Figure 3: User Interface of DesignWeaver. The UI facilitates structured dimensional tagging and interactive exploration of AI-generated designs. Key features include a design document for guidance, a prompt box for input, a dimension palette for organizing and modifying design aspects, and an image panel displaying generated outputs. Users can add or delete dimensions, tag designs, view detailed image information, and curate favorite designs for final selection. This workflow supports iterative refinement and creativity.
</div>

## Implementation details

- **Frontend:** React
- **Backend:** Python + Firebase / Firestore
- **AI Models:** GPT‑4o (prompting), DALL·E 3 (image generation), GPT‑4o‑mini (tag extraction)

<div class="row">
    <div class="col-sm mt-3 mt-md-0">
        {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/user_study_baseline.jpg" width="3784" height="2131" title="user_study_baseline" alt="Baseline study workflow showing participants creating product design prompts without dimensional scaffolding" class="img-fluid rounded z-depth-1" %}
    </div>
</div>
<div class="caption">
    Figure 4: The baseline interface mimics a standard text-to-image setup, excluding scaffolding components.
</div>

## Results

We asked 52 novices to design a chair. One group used DesignWeaver. The other used a text-to-image interface without the palette of design dimensions (Figure 4).

With the palette, participants wrote longer prompts, averaging 48.22 words compared with 23.73 in the baseline group. They also used a wider vocabulary. Did that change the chairs they explored?

<div class="row">
    <div class="col-sm mt-3 mt-md-0">
        {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/user_study_workflow.jpg" width="9727" height="3928" title="user_study_workflow" alt="DesignWeaver study workflow showing how participants use extracted dimensions, prompts, generated images, and favorites" class="img-fluid rounded z-depth-1" %}
    </div>
</div>
<div class="caption">
    Figure 5: Workflow of the user study.
</div>

## Impact

The chairs varied more with DesignWeaver. Look at the histogram in Figure 6. The orange bars cluster farther to the left, where a lower score means the images were less alike. The average CLIP similarity was 0.863 with DesignWeaver and 0.903 with the baseline.

We also asked experts to rate the chairs for novelty. Their ratings averaged 4.09 for DesignWeaver and 3.54 for the baseline.

<div class="row justify-content-sm-center">
    <div class="col-sm-8 mt-3 mt-md-0">
        {% include figure.liquid path="assets/img/project_pics/designweaver/finding_survey_average_ratings_comparison.jpg" width="1993" height="653" title="finding_survey_average_ratings_comparison" alt="Bar chart comparing average survey ratings between DesignWeaver and baseline conditions" class="img-fluid rounded z-depth-1" %}
        <a class="research-lens__open" href="{{ '/assets/img/project_pics/designweaver/finding_survey_average_ratings_comparison.jpg' | relative_url }}">Open original survey chart ↗</a>
    </div>
    <div class="col-sm-4 mt-3 mt-md-0">
        {% include figure.liquid path="assets/img/project_pics/designweaver/finding_image_similarity_scores_distribution.jpg" width="989" height="590" title="finding_image_similarity_scores_distribution" alt="Distribution plot comparing image similarity scores for generated chair concepts" class="img-fluid rounded z-depth-1" %}
        <a class="research-lens__open" href="{{ '/assets/img/project_pics/designweaver/finding_image_similarity_scores_distribution.jpg' | relative_url }}">Open original similarity plot ↗</a>
    </div>
</div>
<div class="caption">
    Figure 6. The bar chart shows how participants rated each tool for turning ideas into prompts, exploring alternatives and refining a design. The histogram shows the distribution of image similarity scores for each group.
</div>

<div class="row">
    <div class="col-sm mt-3 mt-md-0">
        {% include figure.liquid loading="lazy" path="assets/img/project_pics/designweaver/finding_novelty_gallery_.jpg" width="6019" height="6243" title="finding_novelty_gallery_" alt="Gallery comparing the novelty and diversity of chair concepts created with DesignWeaver and baseline workflows" class="img-fluid rounded z-depth-1" %}
        <a class="research-lens__open" href="{{ '/assets/img/project_pics/designweaver/finding_novelty_gallery_.jpg' | relative_url }}">Open original chair gallery ↗</a>
    </div>
</div>
<div class="caption">
    Figure 7: Five chair concepts rated highest for novelty by experts in each condition.
</div>

## Conclusion

The palette helped novices explore a wider range of chairs. Did they get closer to the chair they had in mind? We found no statistically significant difference between groups in how well the images matched participants’ expectations, how satisfied they were with the images, or how well the designs met the brief.

<details class="resource-folder">
  <summary>Research materials</summary>
  <div class="resource-folder__papers">
    <a href="https://arxiv.org/pdf/2502.09867">Paper ↗</a>
    <a href="{{ '/assets/pdf/slides/[CHI25 Version] DesignWeaver.pdf' | relative_url }}">Slides ↗</a>
    <a href="https://github.com/slimykat/DesignWeaver">Code ↗</a>
  </div>
</details>

<details class="project-story-disclosure">
  <summary>Credits</summary>
  <div class="project-story-disclosure-body">
    <p>Visual field: <a href="https://shaders.paper.design/" target="_blank" rel="noopener noreferrer">Paper Shaders' Static Mesh Gradient</a> by <a href="https://paper.design/" target="_blank" rel="noopener noreferrer">Paper</a>.</p>
  </div>
</details>

## BibTeX

{% assign designweaver_publication = site.data.publication_catalog.by_key['tao2024designweaver'] %}

<pre><code>{{ designweaver_publication.citation.bibtex | escape }}</code></pre>
