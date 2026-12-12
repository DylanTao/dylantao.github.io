---
layout: page
title: GraphHSCN
description: We added one virtual node per cluster so distant parts of a graph could exchange messages over a shorter path.
img: assets/img/project_pics/graphhscn/graphhscn-teaser.svg
og_image: https://dylantao.github.io/assets/img/project_pics/graphhscn/graphhscn-teaser.png
image_aspect: 16 / 9
importance: 2
category: research
year: 2023
role: Undergraduate researcher
status: Research prototype
github: https://github.com/camille-004/Graph-HSCN
hide_title: true
cinematic: true
---

<section class="project-case-hero">
  <div class="project-case-copy">
    <p class="project-case-kicker">2023 · Undergraduate research at UC San Diego</p>
    <h1>GraphHSCN</h1>
    <p class="project-case-lede">
      A message can take many hops to cross a graph. Zhishang Luo, Camille Dunning and I gave it a shorter route by adding one virtual node to each cluster.
    </p>
    <div class="project-case-facts">
      <span>Graph learning</span>
      <span>Spectral clustering</span>
      <span>Message passing</span>
    </div>
    <div class="project-case-actions">
      <a href="https://graphhscn.github.io/" target="_blank" rel="noopener noreferrer">See the study</a>
      <a href="https://github.com/camille-004/Graph-HSCN" target="_blank" rel="noopener noreferrer">View code</a>
    </div>
  </div>
  <div class="project-case-media research-figure-stage">
    <figure class="prototype-example">
      {% include figures/cluster-route.svg %}
      <figcaption>Follow the arrows from A to B. The two diamonds on this path let the message cross three edges without passing through the middle cluster. <a href="{{ '/assets/img/project_pics/graphhscn/graphhscn-teaser.png' | relative_url }}">Earlier illustration</a></figcaption>
    </figure>
  </div>
</section>

<section class="project-case-summary" aria-label="GraphHSCN summary">
  <div>
    <span>Question</span>
    <p>What happens when a prediction at one node depends on information many edges away?</p>
  </div>
  <div>
    <span>Build</span>
    <p>We linked each node to its cluster’s virtual node, then linked every pair of virtual nodes.</p>
  </div>
  <div>
    <span>Lesson</span>
    <p>I learned to trace the route a message takes and ask what information survives each step.</p>
  </div>
</section>

## Three kinds of connections

We used spectral clustering to group nodes. The original edges still connect neighbours. A second kind of edge links each member to its cluster’s virtual node. A third connects the virtual nodes to each other. In [GraphHSCN](https://graphhscn.github.io/) we used a different message-passing layer for each kind of edge.

## What gets through

The diagram shows a route that the graph makes possible. Whether a message still carries the detail needed at B is a separate question. We tested the model on peptide graphs and a sample of the Cora citation network. The [project report](https://graphhscn.github.io/) gives the comparisons for each task.
