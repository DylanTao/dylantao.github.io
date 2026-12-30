(function () {
  const root = document.documentElement;
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduceMotion = reduceMotionQuery.matches;
  const homeScriptSrc = document.currentScript?.src || new URL("/assets/js/home.js", window.location.origin).href;
  const homeScriptBase = homeScriptSrc.split("?")[0];
  const threeModuleUrl = new URL("three.module.min.js", homeScriptBase).href;
  const siruiPhotoAssets = {
    dog: new URL("../img/home/sirui_dog.jpg", homeScriptBase).href,
    lizard: new URL("../img/home/sirui_lizard.jpg", homeScriptBase).href,
    capy: new URL("../img/home/sirui_capy.jpg", homeScriptBase).href,
  };
  const revealItems = Array.from(document.querySelectorAll(".home-reveal"));

  const setupBackToTopStageGuard = () => {
    const stage = document.querySelector("[data-home-artifact-stage]");
    const backToTop = document.getElementById("back-to-top");
    if (!(stage instanceof HTMLElement) || !(backToTop instanceof HTMLElement)) return false;

    const originallyInert = backToTop.hasAttribute("inert");
    let isSuppressed = null;

    const setSuppressed = (nextSuppressed) => {
      if (nextSuppressed === isSuppressed) return;
      isSuppressed = nextSuppressed;

      if (nextSuppressed) {
        const activeElement = document.activeElement;
        backToTop.setAttribute("data-home-stage-suppressed", "");
        backToTop.setAttribute("aria-hidden", "true");
        backToTop.setAttribute("inert", "");
        if (activeElement instanceof HTMLElement && (activeElement === backToTop || backToTop.contains(activeElement))) {
          activeElement.blur();
        }
        return;
      }

      backToTop.removeAttribute("data-home-stage-suppressed");
      backToTop.setAttribute("aria-hidden", String(backToTop.classList.contains("hidden")));
      if (!originallyInert) backToTop.removeAttribute("inert");
    };

    const stageIntersectsViewport = () => {
      const rect = stage.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
    };
    const syncSuppression = () => setSuppressed(stageIntersectsViewport());

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(([entry]) => setSuppressed(Boolean(entry?.isIntersecting && entry.intersectionRatio > 0)), {
        threshold: 0,
      });
      observer.observe(stage);
    } else {
      let syncFrame = 0;
      const scheduleSync = () => {
        if (syncFrame) return;
        syncFrame = window.requestAnimationFrame(() => {
          syncFrame = 0;
          syncSuppression();
        });
      };
      window.addEventListener("scroll", scheduleSync, { passive: true });
      window.addEventListener("resize", scheduleSync);
    }

    window.addEventListener("pagehide", () => setSuppressed(false));
    window.addEventListener("pageshow", syncSuppression);
    syncSuppression();
    return true;
  };

  if (!setupBackToTopStageGuard() && document.readyState !== "complete") {
    window.addEventListener("load", setupBackToTopStageGuard, { once: true });
  }

  const isAlreadyReadable = (item) => {
    const rect = item.getBoundingClientRect();
    return rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
  };

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("home-visible"));
  } else {
    revealItems.forEach((item) => {
      if (isAlreadyReadable(item)) item.classList.add("home-visible");
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("home-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
    );

    revealItems.forEach((item) => observer.observe(item));
  }

  root.classList.add("home-motion-ready");

  const sectionItems = Array.from(document.querySelectorAll("[data-home-section]"));
  const railLinks = Array.from(document.querySelectorAll("[data-home-rail-link]"));
  const storyRail = document.querySelector(".home-story-rail");
  const homeTitle = document.querySelector(".home-title");
  let activeRailSection = "";

  const setActiveRailLink = (sectionId) => {
    if (!sectionId || sectionId === activeRailSection) return;
    activeRailSection = sectionId;
    railLinks.forEach((link) => {
      const isActive = link.getAttribute("data-home-rail-link") === sectionId;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    window.dispatchEvent(new CustomEvent("home-active-section-change", { detail: { sectionId } }));
  };

  if (railLinks.length > 0 && sectionItems.length > 0 && "IntersectionObserver" in window) {
    let railUpdateRaf = null;

    const pickReadableSection = () => {
      const navbar = document.getElementById("navbar");
      const headerOffset = navbar ? navbar.getBoundingClientRect().bottom : 0;
      const readingLine = headerOffset + (window.innerHeight - headerOffset) * 0.38;

      return sectionItems
        .map((section) => {
          const rect = section.getBoundingClientRect();
          const visibleTop = Math.max(rect.top, headerOffset);
          const visibleBottom = Math.min(rect.bottom, window.innerHeight);
          const visibleHeight = Math.max(0, visibleBottom - visibleTop);
          const anchor = Math.min(Math.max(readingLine, rect.top), rect.bottom);
          return {
            id: section.getAttribute("data-home-section"),
            distance: Math.abs(anchor - readingLine),
            visibleHeight,
          };
        })
        .filter((section) => section.visibleHeight > 0)
        .sort((a, b) => a.distance - b.distance || b.visibleHeight - a.visibleHeight)[0];
    };

    const syncRailLink = () => {
      const visibleSection = pickReadableSection();

      if (!visibleSection) return;
      setActiveRailLink(visibleSection.id);
    };

    const scheduleRailSync = () => {
      if (railUpdateRaf) return;
      railUpdateRaf = window.requestAnimationFrame(() => {
        railUpdateRaf = null;
        syncRailLink();
      });
    };

    const railObserver = new IntersectionObserver(scheduleRailSync, { rootMargin: "-28% 0px -52% 0px", threshold: [0.08, 0.25, 0.5, 0.75] });

    sectionItems.forEach((section) => railObserver.observe(section));
    railLinks.forEach((link) => {
      link.addEventListener("click", () => setActiveRailLink(link.getAttribute("data-home-rail-link")));
    });
    window.addEventListener("scroll", scheduleRailSync, { passive: true });
    window.addEventListener("resize", scheduleRailSync);
    scheduleRailSync();
  }

  if (storyRail && homeTitle) {
    let railPlacementRaf = null;

    const railViewport = window.matchMedia("(min-width: 1760px) and (min-aspect-ratio: 1/1)");
    const syncRailPlacement = () => {
      if (!railViewport.matches) {
        storyRail.style.removeProperty("--home-rail-top");
        storyRail.removeAttribute("data-rail-compact");
        storyRail.removeAttribute("data-rail-obscured");
        storyRail.removeAttribute("inert");
        return;
      }

      const titleRect = homeTitle.getBoundingClientRect();
      const expandedWidth = Math.min(Math.max(window.innerWidth * 0.07, 89), 116);
      // CSS owns the horizontal position from first paint through font loading.
      const { left: anchor, height: railHeight } = storyRail.getBoundingClientRect();
      const hasExpansionGutter = titleRect.left >= anchor + expandedWidth + 24;
      const navBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom || 57;
      const coastTop = document.querySelector("footer")?.getBoundingClientRect().top ?? innerHeight;
      const preferredTop = Math.min(416, Math.max(128, innerHeight * 0.36));
      const top = Math.min(preferredTop, innerHeight - railHeight - 24, coastTop - railHeight - 24);
      const obscured = top < navBottom + 16;
      storyRail.toggleAttribute("data-rail-compact", !hasExpansionGutter);
      storyRail.style.setProperty("--home-rail-top", `${Math.max(navBottom + 16, top)}px`);
      storyRail.toggleAttribute("data-rail-obscured", obscured);
      storyRail.toggleAttribute("inert", obscured);
    };

    const scheduleRailPlacement = () => {
      if (railPlacementRaf) return;
      railPlacementRaf = window.requestAnimationFrame(() => {
        railPlacementRaf = null;
        syncRailPlacement();
      });
    };

    window.addEventListener("resize", scheduleRailPlacement);
    window.addEventListener(
      "scroll",
      () => {
        if (railViewport.matches) scheduleRailPlacement();
      },
      { passive: true }
    );
    window.addEventListener("orientationchange", scheduleRailPlacement);
    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleRailPlacement).catch(() => {});
    }
    scheduleRailPlacement();
  }

  const createRecordSceneController = (container) => {
    const fallback = container?.querySelector(".home-record-scene-fallback");
    const fallbackArt = fallback?.querySelector(".home-record-art");

    if (!container) {
      return {
        setRecord() {},
        setVisible() {},
        setPlaying() {},
        setDrag() {},
        setArm() {},
        pulse() {},
        dispose() {},
      };
    }

    let THREE = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let recordGroup = null;
    let armGroup = null;
    let labelMaterial = null;
    let accentMaterial = null;
    let textureLoader = null;
    let resizeObserver = null;
    let animationFrame = null;
    let currentRecord = null;
    let displayedRecord = null;
    let pendingRecordTexture = null;
    let recordTransfer = null;
    let isLoaded = false;
    let isLoading = false;
    let mechanicsLoading = null;
    let graphicsFailed = false;
    let disposed = false;
    let isVisible = false;
    let isPlaying = false;
    let inViewport = true;
    let lastFrameTime = 0;
    let recordMotion = null;
    // The tone arm belongs to the turntable: a record only shown (beat 1) is the disc alone.
    let armShown = true;
    const textureCache = new Map();

    const render = () => {
      if (recordMotion) {
        const pose = recordMotion.evidence();
        if (pendingRecordTexture && (pose.lift > 0.44 || reduceMotionQuery.matches)) {
          const readyRecord = pendingRecordTexture;
          pendingRecordTexture = null;
          applyRecordTexture(readyRecord);
        }
        container.style.setProperty("--record-angle", `${pose.angle}rad`);
        container.style.setProperty("--record-arm-yaw", `${pose.yaw}rad`);
        container.style.setProperty("--record-arm-lift", `${(pose.lift - 0.1) * 12}px`);
        if (recordGroup) recordGroup.rotation.z = pose.angle % (Math.PI * 2);
        if (armGroup) {
          armGroup.rotation.z = pose.yaw;
          armGroup.position.z = pose.lift;
        }
      }
      if (!renderer || !scene || !camera) return;
      if (armGroup) armGroup.visible = armShown;
      renderer.render(scene, camera);
    };

    const readAccent = () => getComputedStyle(container).getPropertyValue("--record-accent").trim() || "#b99538";

    const updateAccent = () => {
      if (!THREE || !accentMaterial) return;
      try {
        accentMaterial.color.set(readAccent());
      } catch {
        accentMaterial.color.set("#b99538");
      }
    };

    const resize = () => {
      if (!renderer || !camera) return;
      const rect = container.getBoundingClientRect();
      const size = Math.max(1, Math.round(Math.min(rect.width || 1, rect.height || 1)));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      render();
    };

    const stopLoop = () => {
      lastFrameTime = 0;
      if (!animationFrame) return;
      window.cancelAnimationFrame(animationFrame);
      animationFrame = null;
    };

    const tick = (time) => {
      animationFrame = null;
      if (!isVisible || !inViewport || document.hidden || reduceMotionQuery.matches || !recordMotion || disposed) {
        lastFrameTime = 0;
        if (reduceMotionQuery.matches) recordMotion?.compose();
        render();
        return;
      }

      const elapsed = lastFrameTime ? (time - lastFrameTime) / 1000 : 0;
      lastFrameTime = time;
      recordMotion.advance(elapsed);
      render();

      if (recordMotion.needsFrame()) {
        animationFrame = window.requestAnimationFrame(tick);
      } else {
        lastFrameTime = 0;
      }
    };

    const scheduleRender = () => {
      if (!recordMotion || disposed) return;
      stopLoop();
      if (isVisible && inViewport && !document.hidden && !reduceMotionQuery.matches && recordMotion?.needsFrame()) {
        animationFrame = window.requestAnimationFrame(tick);
      } else {
        if (reduceMotionQuery.matches) recordMotion?.compose();
        render();
      }
    };

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
      container.classList.toggle("is-suspended", document.hidden || !inViewport);
      scheduleRender();
    });
    visibilityObserver.observe(container);
    const resumeVisibleScene = () => {
      container.classList.toggle("is-suspended", document.hidden || !inViewport);
      if (isVisible && !reduceMotionQuery.matches) ensureLoaded();
      scheduleRender();
    };
    document.addEventListener("visibilitychange", resumeVisibleScene);
    reduceMotionQuery.addEventListener("change", resumeVisibleScene);
    container.getRecordEvidence = () => ({
      angle: (recordMotion?.evidence().angle || 0) % (Math.PI * 2),
      playing: isPlaying,
      running: Boolean(animationFrame),
      inViewport,
      loaded: isLoaded,
      fallback: graphicsFailed || !isLoaded,
      mechanicsLoaded: Boolean(recordMotion),
      mechanics: recordMotion?.evidence() || null,
      artwork: labelMaterial?.map?.image?.src || displayedRecord?.src || null,
      cuePending: Boolean(pendingRecordTexture),
      recordTransfer,
      drawCalls: renderer?.info.render.calls || 0,
    });

    const applyRecordTexture = (record, releaseCue = true) => {
      if (!record) return;
      displayedRecord = record;
      if (fallbackArt) fallbackArt.style.backgroundImage = `url("${record.src}")`;
      const completeTransfer = () => {
        if (releaseCue && currentRecord?.src === record.src && !pendingRecordTexture) {
          recordTransfer = recordMotion?.evidence();
          recordMotion?.completeCue();
        }
      };
      if (!isLoaded || !textureLoader || !labelMaterial) {
        completeTransfer();
        return;
      }

      const cachedTexture = textureCache.get(record.src);
      if (cachedTexture) {
        labelMaterial.map = cachedTexture;
        labelMaterial.needsUpdate = true;
        completeTransfer();
        render();
        return;
      }

      textureLoader.load(
        record.src,
        (texture) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = Math.min(renderer?.capabilities?.getMaxAnisotropy?.() || 1, 8);
          textureCache.set(record.src, texture);
          if (displayedRecord?.src === record.src) {
            labelMaterial.map = texture;
            labelMaterial.needsUpdate = true;
            completeTransfer();
            render();
          }
        },
        undefined,
        () => {
          if (disposed) return;
          completeTransfer();
          render();
        }
      );
    };

    const buildScene = () => {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.domElement.className = "home-record-canvas";
      renderer.setClearColor(0x000000, 0);
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 0, 7.35);
      camera.lookAt(0, 0, 0);

      const ambient = new THREE.AmbientLight(0xffffff, 1.45);
      const key = new THREE.DirectionalLight(0xffffff, 1.75);
      key.position.set(-2.1, 3.2, 5.5);
      const low = new THREE.DirectionalLight(0xffe4c8, 0.56);
      low.position.set(3.4, -2.4, 3.2);
      scene.add(ambient, key, low);

      const platterMaterial = new THREE.MeshStandardMaterial({
        color: 0xbec6c3,
        metalness: 0.75,
        roughness: 0.4,
      });
      const vinylMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x111214,
        metalness: 0,
        roughness: 0.36,
        ior: 1.52,
        anisotropy: 0.65,
      });
      // Concentric grooves have a circular tangent, not an image highlight
      // glued to the rotating label. Filter their pigment below one pixel.
      vinylMaterial.onBeforeCompile = (shader) => {
        shader.vertexShader = "varying vec2 recordPoint;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nrecordPoint=position.xy;");
        shader.fragmentShader = "varying vec2 recordPoint;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
          #include <color_fragment>
          float recordRadius=length(recordPoint);
          float grooveFilter=exp(-.5*pow(fwidth(recordRadius)*440.,2.));
          diffuseColor.rgb*=.94+.06*cos(recordRadius*440.)*grooveFilter;
        `
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <lights_physical_fragment>",
          `
          #include <lights_physical_fragment>
          #ifdef USE_ANISOTROPY
          material.anisotropyT=normalize(tbn[0]*(-recordPoint.y)+tbn[1]*recordPoint.x);
          material.anisotropyB=normalize(cross(normal,material.anisotropyT));
          #endif
        `
        );
      };
      vinylMaterial.customProgramCacheKey = () => "vinyl-circular-grooves-v1";
      labelMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.46,
        metalness: 0.02,
      });
      accentMaterial = new THREE.MeshStandardMaterial({
        color: 0xb99538,
        metalness: 0.18,
        roughness: 0.38,
      });
      const spindleMaterial = new THREE.MeshStandardMaterial({
        color: 0xf2eee3,
        metalness: 0.7,
        roughness: 0.24,
        transparent: true,
        opacity: 0.72,
      });
      const darkDetailMaterial = new THREE.MeshStandardMaterial({
        color: 0x1d2020,
        metalness: 0.18,
        roughness: 0.48,
      });
      const armMaterial = new THREE.MeshStandardMaterial({
        color: 0x6f7070,
        metalness: 0.62,
        roughness: 0.26,
      });
      const armDarkMaterial = new THREE.MeshStandardMaterial({
        color: 0x292b2b,
        metalness: 0.26,
        roughness: 0.48,
      });
      const recordSheenMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
      });

      const baseGroup = new THREE.Group();
      baseGroup.rotation.x = -0.13;
      baseGroup.rotation.y = 0.03;
      scene.add(baseGroup);

      const platter = new THREE.Mesh(new THREE.CircleGeometry(2.64, 160), platterMaterial);
      platter.position.z = -0.08;
      baseGroup.add(platter);
      const platterRimMaterial = accentMaterial.clone();
      platterRimMaterial.transparent = true;
      platterRimMaterial.opacity = 0.2;
      const platterRim = new THREE.Mesh(new THREE.RingGeometry(2.48, 2.6, 176), platterRimMaterial);
      platterRim.position.z = -0.024;
      baseGroup.add(platterRim);
      const platterStrobeMaterial = armMaterial.clone();
      platterStrobeMaterial.transparent = true;
      platterStrobeMaterial.opacity = 0.28;
      const platterStrobes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.052, 0.012, 0.012), platterStrobeMaterial, 30);
      const strobePose = new THREE.Object3D();
      for (let index = 0; index < 30; index += 1) {
        const angle = (index / 30) * Math.PI * 2;
        strobePose.position.set(Math.cos(angle) * 2.55, Math.sin(angle) * 2.55, -0.004);
        strobePose.rotation.z = angle;
        strobePose.updateMatrix();
        platterStrobes.setMatrixAt(index, strobePose.matrix);
      }
      platterStrobes.instanceMatrix.needsUpdate = true;
      baseGroup.add(platterStrobes);

      const recordShadow = new THREE.Mesh(
        new THREE.RingGeometry(0.7, 2.5, 160),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false })
      );
      recordShadow.position.set(0.08, -0.1, -0.045);
      baseGroup.add(recordShadow);

      recordGroup = new THREE.Group();
      recordGroup.position.z = 0.02;
      baseGroup.add(recordGroup);

      const vinyl = new THREE.Mesh(new THREE.RingGeometry(0.82, 2.42, 192), vinylMaterial);
      vinyl.geometry.computeTangents();
      recordGroup.add(vinyl);

      [
        { inner: 1.12, outer: 1.18, opacity: 0.028 },
        { inner: 1.52, outer: 1.6, opacity: 0.038 },
        { inner: 1.96, outer: 2.06, opacity: 0.03 },
      ].forEach((band) => {
        const material = recordSheenMaterial.clone();
        material.opacity = band.opacity;
        const sheen = new THREE.Mesh(new THREE.RingGeometry(band.inner, band.outer, 192), material);
        sheen.position.z = 0.019;
        recordGroup.add(sheen);
      });

      const label = new THREE.Mesh(new THREE.CircleGeometry(0.94, 128), labelMaterial);
      label.position.z = 0.052;
      recordGroup.add(label);

      const labelRim = new THREE.Mesh(new THREE.RingGeometry(0.945, 0.99, 128), accentMaterial);
      labelRim.position.z = 0.058;
      recordGroup.add(labelRim);
      const labelInnerRim = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.205, 80), accentMaterial.clone());
      labelInnerRim.material.transparent = true;
      labelInnerRim.material.opacity = 0.5;
      labelInnerRim.position.z = 0.066;
      recordGroup.add(labelInnerRim);
      const labelHole = new THREE.Mesh(new THREE.CircleGeometry(0.09, 48), darkDetailMaterial);
      labelHole.position.z = 0.071;
      recordGroup.add(labelHole);

      const outerBevel = new THREE.Mesh(new THREE.RingGeometry(2.37, 2.46, 192), accentMaterial);
      outerBevel.position.z = 0.063;
      outerBevel.material = accentMaterial.clone();
      outerBevel.material.transparent = true;
      outerBevel.material.opacity = 0.24;
      recordGroup.add(outerBevel);
      const outerCatchlight = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.24, 192), recordSheenMaterial.clone());
      outerCatchlight.material.opacity = 0.058;
      outerCatchlight.position.z = 0.074;
      recordGroup.add(outerCatchlight);

      // Light stays in the room while the label turns beneath it.
      const sheenGeometry = new THREE.RingGeometry(1.03, 2.37, 128);
      const sheenColors = [];
      const sheenPositions = sheenGeometry.getAttribute("position");
      for (let index = 0; index < sheenPositions.count; index += 1) {
        const angle = Math.atan2(sheenPositions.getY(index), sheenPositions.getX(index));
        const intensity = Math.pow(Math.max(0, Math.cos((angle - 2.3) * 2)), 18);
        sheenColors.push(intensity, intensity * 0.94, intensity * 0.82);
      }
      sheenGeometry.setAttribute("color", new THREE.Float32BufferAttribute(sheenColors, 3));
      const lightSweep = new THREE.Mesh(
        sheenGeometry,
        new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      lightSweep.position.z = 0.1;
      baseGroup.add(lightSweep);

      const spindleWasher = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0065, 10, 44), spindleMaterial);
      spindleWasher.position.z = 0.124;
      baseGroup.add(spindleWasher);
      const centerPin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.095, 28), spindleMaterial);
      centerPin.rotation.x = Math.PI / 2;
      centerPin.position.z = 0.13;
      baseGroup.add(centerPin);
      const centerPinTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 12), spindleMaterial);
      centerPinTip.scale.set(1, 1, 0.46);
      centerPinTip.position.z = 0.185;
      baseGroup.add(centerPinTip);

      armGroup = new THREE.Group();
      armGroup.position.set(1.55, 1.56, 0.36);
      armGroup.rotation.z = 0.28;
      baseGroup.add(armGroup);

      const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 48), spindleMaterial);
      pivot.rotation.x = Math.PI / 2;
      pivot.position.set(0, 0, 0.03);
      armGroup.add(pivot);
      const pivotCap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 10, 48), accentMaterial);
      pivotCap.position.z = 0.098;
      armGroup.add(pivotCap);

      const counterWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 36), armMaterial);
      counterWeight.rotation.x = Math.PI / 2;
      counterWeight.position.set(0.04, 0.23, 0.08);
      armGroup.add(counterWeight);
      const counterWeightRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.008, 8, 40), armDarkMaterial);
      counterWeightRim.position.set(0.04, 0.23, 0.176);
      armGroup.add(counterWeightRim);
      const cueLever = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.032), armDarkMaterial);
      cueLever.position.set(-0.08, 0.2, 0.12);
      cueLever.rotation.z = -0.22;
      armGroup.add(cueLever);

      const armCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-0.05, -0.08, 0.1),
          new THREE.Vector3(0.12, -0.75, 0.105),
          new THREE.Vector3(-0.08, -1.8, 0.095),
          new THREE.Vector3(-0.45, -2.82, 0.08),
        ],
        false,
        "catmullrom",
        0.42
      );
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 52, 0.034, 12, false), armMaterial);
      armGroup.add(arm);
      const armHighlight = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 52, 0.009, 8, false), spindleMaterial);
      armHighlight.position.set(0.015, 0.008, 0.028);
      armGroup.add(armHighlight);

      const headshell = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.058), accentMaterial);
      headshell.position.set(-0.43, -2.74, 0.09);
      headshell.rotation.z = 0.22;
      armGroup.add(headshell);
      [
        [-0.37, -2.7],
        [-0.49, -2.78],
      ].forEach(([x, y]) => {
        const screw = new THREE.Mesh(new THREE.CircleGeometry(0.018, 14), spindleMaterial);
        screw.position.set(x, y, 0.124);
        armGroup.add(screw);
      });

      const cartridge = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.105, 0.065), armDarkMaterial);
      cartridge.position.set(-0.49, -2.86, 0.04);
      cartridge.rotation.z = 0.22;
      armGroup.add(cartridge);
      const cantileverCurve = new THREE.CatmullRomCurve3(
        [new THREE.Vector3(-0.49, -2.86, 0.02), new THREE.Vector3(-0.5, -2.91, -0.01), new THREE.Vector3(-0.5, -2.95, -0.052)],
        false,
        "catmullrom",
        0.5
      );
      const cantilever = new THREE.Mesh(new THREE.TubeGeometry(cantileverCurve, 18, 0.006, 8, false), spindleMaterial);
      armGroup.add(cantilever);

      const stylus = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.16, 18), armDarkMaterial);
      stylus.rotation.x = Math.PI;
      stylus.position.set(-0.5, -2.92, -0.02);
      armGroup.add(stylus);
      const stylusTip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 8), accentMaterial);
      stylusTip.position.set(-0.5, -2.95, -0.075);
      armGroup.add(stylusTip);
      const stylusGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.072, 24),
        new THREE.MeshBasicMaterial({ color: 0xb99538, transparent: true, opacity: 0.16, depthWrite: false })
      );
      stylusGlow.position.set(-0.5, -2.95, -0.075);
      armGroup.add(stylusGlow);

      updateAccent();
      recordMotion.setPlaying(isPlaying);
      resize();
      render();
      container.classList.add("is-three-record");

      resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
      if (resizeObserver) {
        resizeObserver.observe(container);
      } else {
        window.addEventListener("resize", resize);
      }
    };

    const ensureMechanics = () => {
      if (!mechanicsLoading)
        mechanicsLoading = import(new URL("home-scene/record-motion.mjs", homeScriptBase).href).then((module) => {
          if (disposed) return;
          recordMotion = module.createRecordMotion();
          recordMotion.setPlaying(isPlaying);
          if (reduceMotionQuery.matches) recordMotion.compose();
          container.classList.add("is-physical-record");
          scheduleRender();
        });
      return mechanicsLoading;
    };

    const ensureLoaded = async () => {
      if (isLoaded || isLoading || graphicsFailed || reduceMotionQuery.matches || !isVisible || disposed) return;
      isLoading = true;
      try {
        await ensureMechanics();
        THREE = await import(threeModuleUrl);
        if (disposed) return;
        textureLoader = new THREE.TextureLoader();
        buildScene();
        isLoaded = true;
        // Preserve the already visible fallback record if graphics arrive in
        // the middle of a cue. Loading Three must not shortcut the raised arm.
        applyRecordTexture(displayedRecord || currentRecord, false);
        scheduleRender();
      } catch {
        graphicsFailed = true;
        container.classList.add("is-three-record-failed");
      } finally {
        isLoading = false;
        scheduleRender();
      }
    };

    return {
      setRecord(record) {
        const cue = currentRecord && currentRecord.src !== record.src && isPlaying && recordMotion && !reduceMotionQuery.matches;
        const hold = pendingRecordTexture && !reduceMotionQuery.matches;
        if (cue) {
          recordMotion?.cue(true);
        }
        currentRecord = record;
        updateAccent();
        if (cue || hold) {
          // Pause and repeated selection must retain an unfinished raised-arm
          // transfer. The latest record still waits for physical clearance.
          pendingRecordTexture = record;
        } else {
          pendingRecordTexture = null;
          applyRecordTexture(record);
        }
        scheduleRender();
      },
      setVisible(nextVisible) {
        isVisible = nextVisible;
        container.classList.toggle("is-visible", isVisible);
        if (isVisible) {
          ensureMechanics();
          ensureLoaded();
        }
        scheduleRender();
      },
      setPlaying(nextPlaying) {
        isPlaying = nextPlaying;
        recordMotion?.setPlaying(isPlaying);
        container.classList.toggle("is-playing", isPlaying);
        scheduleRender();
      },
      setArm(nextShown) {
        if (armShown === Boolean(nextShown)) return;
        armShown = Boolean(nextShown);
        render();
      },
      setDrag(x, tilt) {
        container.style.setProperty("--record-drag-x", `${x.toFixed(2)}px`);
        container.style.setProperty("--record-drag-tilt", `${tilt.toFixed(2)}deg`);
      },
      pulse() {
        container.classList.add("is-found-pulse");
        window.setTimeout(() => container.classList.remove("is-found-pulse"), 520);
      },
      dispose() {
        disposed = true;
        stopLoop();
        visibilityObserver.disconnect();
        document.removeEventListener("visibilitychange", resumeVisibleScene);
        reduceMotionQuery.removeEventListener("change", resumeVisibleScene);
        if (resizeObserver) resizeObserver.disconnect();
        if (!resizeObserver) window.removeEventListener("resize", resize);
        textureCache.forEach((texture) => texture.dispose());
        const materials = new Set();
        scene?.traverse((object) => {
          if (object.isInstancedMesh) object.dispose();
          object.geometry?.dispose();
          if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material));
        });
        materials.forEach((material) => material.dispose());
        renderer?.dispose();
      },
    };
  };

  const homeControllerURL = new URL("home-scene/controller.mjs?v=indices-20261230", homeScriptBase);

  // Follow intent only after load and an idle turn. The browser owns navigation hints.
  // A sustained interest in 3D fetches just its manifest. No module, model or canvas.
  const offerHomeHints = (button, scene) => {
    const eligible = () => {
      const network = navigator.connection;
      return (
        document.visibilityState === "visible" &&
        navigator.onLine &&
        network?.saveData === false &&
        network.effectiveType === "4g" &&
        network.downlink >= 5 &&
        !network.metered &&
        (!network.type || network.type === "wifi" || network.type === "ethernet")
      );
    };
    if (!window.requestIdleCallback || !navigator.connection || homeControllerURL.origin !== location.origin) return;
    const start = () => {
      let ready = false,
        pending = false,
        attempted = false,
        rules,
        delay,
        idle;
      const cancel = () => {
        clearTimeout(delay);
        if (idle !== undefined) window.cancelIdleCallback(idle);
        delay = idle = undefined;
      };
      const activate = () => {
        pending = false;
        if (!eligible()) return;
        ready = true;
        if (window.HTMLScriptElement?.supports?.("speculationrules")) {
          const publications = new URL("../../publications/", homeScriptBase);
          rules = document.createElement("script");
          rules.type = "speculationrules";
          rules.textContent = JSON.stringify({
            prefetch: [{ source: "document", where: { href_matches: publications.href }, eagerness: "moderate" }],
          });
          document.head.append(rules);
        }
      };
      // A return to this tab can restore the browser's rule, never a past hover.
      const sync = () => {
        if (!eligible()) {
          ready = false;
          cancel();
          scene.cancelPreload();
          rules?.remove();
          rules = undefined;
        } else if (!ready && !pending) {
          pending = true;
          window.requestIdleCallback(activate);
        }
      };
      document.addEventListener("visibilitychange", sync);
      navigator.connection.addEventListener?.("change", sync);
      window.addEventListener("offline", sync);
      window.addEventListener("online", sync);
      sync();
      if (button && button.getAttribute("aria-pressed") === "false") {
        const approach = (event) => {
          if (!ready || attempted || event.pointerType === "touch") return;
          cancel();
          delay = setTimeout(() => {
            idle = window.requestIdleCallback(() => {
              if (attempted || !eligible() || button.getAttribute("aria-pressed") !== "false" || !button.matches(":hover,:focus-visible")) return;
              attempted = true;
              scene.preload();
            });
          }, 200);
        };
        button.addEventListener("pointerenter", approach);
        button.addEventListener("focus", approach);
        for (const type of ["pointerleave", "blur", "click"]) button.addEventListener(type, cancel);
      }
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
  };

  // The 2D album state stays here; the inhabited world loads only on demand.
  const createDeskCornerSceneController = (container, records, artifacts) => {
    let controller = null;
    let loading = null;
    let opening = null;
    let generation = 0;
    let failedImports = 0;
    const ui = container.closest("[data-home-artifact-stage]").querySelector("[data-home-world-controls]");
    const state = { visible: false, index: 0, spinning: false, dropped: [], callbacks: {} };
    // The manifest can travel with the import. Only the mounted controller may
    // start models, and only one opening can take this mutable configuration.
    const requestManifest = (priority) => {
      if (opening) return;
      const url = new URL("../../models/home/manifest.json", homeControllerURL);
      url.searchParams.set("v", homeControllerURL.searchParams.get("v"));
      const abort = new AbortController();
      const data = fetch(url, { priority, signal: abort.signal })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
      opening = { data, cancel: () => abort.abort() };
    };
    const cancelOpening = () => {
      opening?.cancel();
      opening = null;
    };
    // Committed sun-arc changes move the home's routine; "Now" returns it to San Diego time.
    window.addEventListener("siteTimeChange", (event) => {
      if (!controller || !event.detail?.committed) return;
      if (event.detail.preview != null) controller.setTimePreview(event.detail.preview);
      else controller.returnToNow();
    });
    const setPendingVisibility = (value) => {
      container.classList.toggle("is-visible", value);
      container.setAttribute("aria-hidden", String(!value));
      ui.hidden = !value;
      ui.inert = !value;
      if (!value) container.removeAttribute("aria-busy");
    };
    const openScene = () => {
      requestManifest("auto");
      if (!loading) {
        const ticket = generation;
        const requested = homeControllerURL.href;
        loading = import(requested)
          .catch((error) => {
            // A failed import stays in the document's module map. Give the
            // next deliberate opening a fresh address, even after a 2D exit.
            if (requested === homeControllerURL.href) homeControllerURL.searchParams.set("retry", ++failedImports);
            throw error;
          })
          .then((module) => {
            // Module fetches cannot be aborted. A 2D escape or disposal must
            // not let their late completion create another inhabited world.
            if (ticket !== generation || !state.visible) return null;
            controller = module.createCoastalHome(container, records, artifacts, opening);
            ui.querySelector("[data-world-fullscreen]").disabled = false;
            opening = null;
            controller.setCallbacks(state.callbacks);
            controller.setActiveRecord(state.index);
            controller.setSpinning(state.spinning);
            controller.setDroppedRecords(state.dropped);
            // An hour chosen on the theme panel's sun arc previews this home too (sun-arc.mjs).
            if (window.siteTime?.preview != null) controller.setTimePreview(window.siteTime.preview);
            // The one successful import owns the first resize and routine refresh.
            // More taps while it is in flight only update which view is wanted.
            controller.setVisible(true);
          })
          .catch(() => {
            if (ticket !== generation || !state.visible) return null;
            cancelOpening();
            container.dataset.sceneState = "failed";
            container.dataset.loadingStage = "failed";
            container.removeAttribute("aria-busy");
            ui.querySelector("[data-world-status]").textContent = "3D couldn’t load. The 2D desk is ready.";
            container.dispatchEvent(new CustomEvent("home-scene-unavailable", { bubbles: true }));
            return null;
          })
          .finally(() => {
            if (ticket === generation) loading = null;
          });
      }
    };
    return {
      preload() {
        if (!controller && !state.visible) requestManifest("low");
      },
      cancelPreload() {
        if (!state.visible) cancelOpening();
      },
      setVisible(value) {
        if (value && state.visible && (loading || controller)) return;
        state.visible = value;
        if (controller) {
          controller.setVisible(value);
          return;
        }
        setPendingVisibility(value);
        if (!value) cancelOpening();
        if (value) {
          container.dataset.sceneState = "loading";
          container.dataset.loadingStage = "modules";
          container.setAttribute("aria-busy", "true");
          ui.querySelector("[data-world-status]").textContent = "Opening the 3D scene.";
          // The status is live, but the scene controls have no listeners until
          // the module mounts. The controller opens Rooms when the view is ready.
          ui.querySelector("[data-world-fullscreen]").disabled = true;
          ui.querySelector("[data-world-places]").inert = true;
          ui.querySelector("[data-world-view]").disabled = true;
          openScene();
        }
      },
      setActiveRecord(index) {
        state.index = index;
        controller?.setActiveRecord(index);
      },
      setSpinning(value) {
        state.spinning = value;
        controller?.setSpinning(value);
      },
      setDroppedRecords(indices, options) {
        state.dropped = [...indices];
        controller?.setDroppedRecords(indices, options);
      },
      setCallbacks(value) {
        state.callbacks = value;
        controller?.setCallbacks(value);
      },
      resetView() {
        controller?.resetView();
      },
      dispose() {
        generation++;
        state.visible = false;
        cancelOpening();
        controller?.dispose();
        controller = null;
        loading = null;
        setPendingVisibility(false);
      },
    };
  };

  const portrait = document.getElementById("home-profile-image-container");
  if (!portrait) return;

  const hoverLayer = portrait.querySelector(".home-profile-image-hover-layer");

  const splitAttribute = (name, separator) => (portrait.getAttribute(name) || "").split(separator).filter(Boolean);

  const setupRecordPortrait = () => {
    const recordImages = splitAttribute("data-record-images", "|");
    if (!hoverLayer || recordImages.length === 0) return false;

    const stage = document.querySelector("[data-home-artifact-stage]");
    const pile = document.querySelector("[data-home-record-pile]");
    const recordTitles = splitAttribute("data-record-titles", "|");
    const recordArtists = splitAttribute("data-record-artists", "|");
    const recordDurations = splitAttribute("data-record-durations", "|");
    const recordTones = splitAttribute("data-record-tones", "|");
    const recordCovers = splitAttribute("data-record-covers", "|");
    const recordOriginals = splitAttribute("data-record-originals", "|");
    const recordSources = splitAttribute("data-record-sources", "|");
    const trackMetadata = (name) => (portrait.getAttribute(`data-record-track-${name}`) || "").split("|");
    const trackSources = trackMetadata("sources");
    const trackTitles = trackMetadata("titles");
    const trackSeconds = trackMetadata("seconds");
    const trackCovers = trackMetadata("covers");
    const spinButton = document.querySelector("[data-home-record-play]");
    const previousButton = document.querySelector("[data-home-record-prev]");
    const nextButton = document.querySelector("[data-home-record-next]");
    const recordSceneElement = portrait.querySelector("[data-home-record-scene]");
    const recordPlayer = portrait.closest(".home-record-player") || portrait;
    const recordOpener = recordPlayer.querySelector("[data-home-record-open]");
    const recordConsole = recordPlayer.querySelector("[data-home-record-console]");
    const trackCover = recordPlayer.querySelector("[data-home-record-track-cover]");
    const trackElement = recordPlayer.querySelector("[data-home-record-audio]");
    const trackTitle = recordPlayer.querySelector("[data-home-record-track-title]");
    const trackSeek = recordPlayer.querySelector("[data-home-record-seek]");
    const trackElapsed = recordPlayer.querySelector("[data-home-record-elapsed]");
    const trackDuration = recordPlayer.querySelector("[data-home-record-duration]");
    const trackStatus = recordPlayer.querySelector("[data-home-record-status]");
    const recordFallbackArt = recordSceneElement?.querySelector(".home-record-art");
    const recordScene = createRecordSceneController(recordSceneElement);
    const deskSceneElement = stage?.querySelector("[data-home-desk-scene]");
    const deskModeButtons = stage ? Array.from(stage.querySelectorAll("[data-home-desk-mode]")) : [];
    const deskWelcome = stage?.querySelector(".home-world-welcome");
    const greeting = deskWelcome?.textContent;
    deskWelcome?.setAttribute("role", "status");
    const deskControls = stage?.querySelector("[data-home-desk-controls]");
    const deskPreviousButton = deskControls?.querySelector('[data-home-desk-control="previous"]');
    const deskNextButton = deskControls?.querySelector('[data-home-desk-control="next"]');
    const deskSpinButton = deskControls?.querySelector('[data-home-desk-control="spin"]');
    const deskResetButton = deskControls?.querySelector('[data-home-desk-control="reset"]');
    const deskControlItems = deskControls ? Array.from(deskControls.querySelectorAll("button, a")) : [];
    const artifactCards = Array.from(document.querySelectorAll(".home-artifact-card"))
      .slice(0, 2)
      .map((card) => ({
        label: card.querySelector(".home-artifact-copy > span")?.textContent?.trim() || "",
        title: card.querySelector(".home-artifact-copy strong")?.textContent?.trim() || "",
        url: card.getAttribute("href") || "",
      }));

    const records = recordImages.map((src, index) => ({
      src,
      original: recordOriginals[index] || src,
      cover: recordCovers[index] || src,
      title: recordTitles[index] || "Meme record",
      artist: recordArtists[index] || "",
      duration: recordDurations[index] || "",
      tone: recordTones[index] || "submarine",
      source: recordSources[index] || "",
      track: { source: trackSources[index], title: trackTitles[index], cover: trackCovers[index], seconds: Number(trackSeconds[index]) || 0 },
    }));
    const deskScene = createDeskCornerSceneController(deskSceneElement, records, artifactCards);
    // Records use an 800px WebP variant; a build without ImageMagick falls back to the original art.
    const preloadedRecords = records.map((record) => {
      const image = new Image();
      image.addEventListener(
        "error",
        () => {
          if (record.src === record.original) return;
          record.src = record.original;
          image.src = record.original;
        },
        { once: true }
      );
      image.src = record.src;
      return image;
    });

    const droppedRecords = new Set();
    const droppedRecordOrder = [];
    let activeCard = null;
    let recordIndex = 0;
    let imageTicket = 0;
    let pendingRecordAdvance = 0;
    let recordIntentRevision = 0;
    let isPreviewing = false;
    let isPointerOverRecordPlayer = false;
    let dismissRecordHover = false;
    let restoringRecordFocus = false;
    let isRecordEngaged = false;
    let isSpinning = false;
    // The hero tells one small story in three beats (Sirui, December 7, 2026: "on hover, first
    // transition into a vynl disk and we can click that is slightly having a 3d feeling? and then,
    // intially, we still just have coffee stain, and only when ppl click vynl disk to start palying we
    // entering 3d, and see the coffee mug"). At rest: the portrait. Beat 1, a resting pointer, keyboard
    // focus or a first tap: the portrait becomes the record, a still object that leans toward the
    // pointer; the page stays flat. Beat 2, a click on that record: the music starts in the same
    // gesture and the column tips into the desk (home-desk/desk.mjs), where the record lies on its
    // platter. The stage's data-record-beat says which: rest, preview or open.
    let isDiscPreview = false;
    let isOnPlatter = false;
    let hoverIntentTimer = 0;
    let touchPreviewTimer = 0;
    let playAttempt = 0;
    let playRequested = false;
    let replacingTrack = false;
    let sharedAttachment = null;
    let sharedSoundOn = Boolean(window.siteSound?.evidence()?.on);
    let pendingSeek = null;
    let activePointerId = null;
    let gestureStartX = 0;
    let gestureStartY = 0;
    let lastShakeX = 0;
    let lastShakeDirection = 0;
    let shakeCount = 0;
    let suppressNextPlayerClick = false;
    let shakeSuppressionTimer = 0;
    let reflowRecordCardsFrame = 0;
    let recordDropSequence = 0;
    let shakeShouldReplayAllRecords = false;
    let deskModePointerTarget = null;

    const compactPileQuery = window.matchMedia("(max-width: 767px)");

    const getCurrentRecord = () => records[Math.max(0, recordIndex)] || records[0];
    const recordDeskVisible = () => stage?.dataset.deskMode !== "3d";
    const syncTrackCover = (track) => {
      if (!trackCover || recordConsole.hidden) return;
      trackCover.hidden = !track.cover;
      if (track.cover && trackCover.getAttribute("src") !== track.cover) trackCover.src = track.cover;
    };

    const syncRecordBeat = () => {
      if (stage) stage.dataset.recordBeat = !recordConsole.hidden ? "open" : isDiscPreview ? "preview" : "rest";
    };

    const setRecordPlayerOpen = (open, { restoreFocus = false, dismissHover = false } = {}) => {
      if (open && !recordDeskVisible()) return;
      if (!open) {
        // The returning portrait can pass under a stationary mouse as the desk closes.
        // Ignore layout-driven leave/enter pairs until the visitor moves the pointer again.
        if (dismissHover) dismissRecordHover = true;
        // Move focus before hiding the controls, preserving the native focus ring.
        if (restoreFocus) {
          restoringRecordFocus = true;
          recordOpener.focus({ preventScroll: true });
          restoringRecordFocus = false;
        }
      }
      recordConsole.hidden = !open;
      recordOpener.setAttribute("aria-expanded", String(open));
      if (open) syncTrackCover(getCurrentRecord().track);
      // Opening the desk puts the record on its platter; closing leaves hideRecord() to the caller.
      isOnPlatter = open;
      if (open) {
        isDiscPreview = false;
        portrait.classList.remove("is-disc-preview");
        discLean.release();
        recordScene.setArm(true);
      }
      syncRecordBeat();
      if (open && !isRecordEngaged && !isSpinning) void showRecord(Math.max(0, recordIndex), { vinyl: true });
      else syncRecordVisualState();
    };

    // Beat 1: the record alone, lifted a little off the page and leaning toward the pointer (up to 7
    // degrees about each axis), on one element, with a critically damped follow driven by animation
    // frames. Reduced motion or paused site motion: no lean and no lift, only the cross-fade.
    const discLean = (() => {
      const MAX_TILT = 7;
      const OMEGA = 38;
      const axes = { x: { value: 0, velocity: 0, target: 0 }, y: { value: 0, velocity: 0, target: 0 }, lift: { value: 0, velocity: 0, target: 0 } };
      let frame = 0;
      let last = 0;
      const still = () => reduceMotionQuery.matches || Boolean(window.siteMotion?.paused);
      const write = () => {
        const { x, y, lift } = axes;
        const style = portrait.style;
        style.setProperty("--disc-tilt-x", `${(-y.value * MAX_TILT).toFixed(3)}deg`);
        style.setProperty("--disc-tilt-y", `${(x.value * MAX_TILT).toFixed(3)}deg`);
        style.setProperty("--disc-lift", lift.value.toFixed(4));
        style.setProperty("--disc-lean-x", x.value.toFixed(4));
        style.setProperty("--disc-lean-y", y.value.toFixed(4));
      };
      const clear = () => {
        portrait.classList.remove("is-disc-leaning");
        for (const name of ["--disc-tilt-x", "--disc-tilt-y", "--disc-lift", "--disc-lean-x", "--disc-lean-y"]) portrait.style.removeProperty(name);
      };
      const step = (time) => {
        frame = 0;
        const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
        last = time;
        let moving = false;
        // Sub-steps keep the spring stable on a slow frame.
        const steps = Math.ceil(dt / (1 / 240));
        for (let i = 0; i < steps; i += 1) {
          const h = dt / steps;
          for (const axis of Object.values(axes)) {
            const acceleration = OMEGA * OMEGA * (axis.target - axis.value) - 2 * OMEGA * axis.velocity;
            axis.velocity += acceleration * h;
            axis.value += axis.velocity * h;
          }
        }
        for (const axis of Object.values(axes)) {
          if (Math.abs(axis.target - axis.value) > 0.0008 || Math.abs(axis.velocity) > 0.004) moving = true;
          else {
            axis.value = axis.target;
            axis.velocity = 0;
          }
        }
        const resting = !moving && axes.lift.target === 0 && axes.x.target === 0 && axes.y.target === 0;
        if (resting) {
          last = 0;
          clear();
          return;
        }
        write();
        if (moving) frame = requestAnimationFrame(step);
        else last = 0;
      };
      const run = () => {
        if (!frame) frame = requestAnimationFrame(step);
      };
      return {
        // x, y: the pointer over the record, -1 to 1 from its centre (y down); null keeps the lean.
        aim(x = null, y = null) {
          if (still()) return;
          portrait.classList.add("is-disc-leaning");
          axes.lift.target = 1;
          if (x !== null) axes.x.target = Math.max(-1, Math.min(1, x));
          if (y !== null) axes.y.target = Math.max(-1, Math.min(1, y));
          run();
        },
        level() {
          axes.x.target = 0;
          axes.y.target = 0;
          if (portrait.classList.contains("is-disc-leaning")) run();
        },
        release() {
          for (const axis of Object.values(axes)) axis.target = 0;
          if (portrait.classList.contains("is-disc-leaning")) run();
        },
        evidence: () => ({ x: axes.x.value, y: axes.y.value, lift: axes.lift.value, running: Boolean(frame) }),
      };
    })();

    const showDisc = ({ x = null, y = null } = {}) => {
      window.clearTimeout(hoverIntentTimer);
      hoverIntentTimer = 0;
      if (!recordDeskVisible() || !recordConsole.hidden) return;
      if (!isDiscPreview) {
        isDiscPreview = true;
        portrait.classList.add("is-disc-preview");
        recordScene.setArm(false);
        syncRecordBeat();
        void showRecord(Math.max(0, recordIndex), { vinyl: true });
      }
      discLean.aim(x, y);
    };

    const hideDisc = () => {
      window.clearTimeout(hoverIntentTimer);
      window.clearTimeout(touchPreviewTimer);
      hoverIntentTimer = 0;
      touchPreviewTimer = 0;
      if (!isDiscPreview) return;
      isDiscPreview = false;
      portrait.classList.remove("is-disc-preview");
      discLean.release();
      syncRecordBeat();
      if (recordConsole.hidden) hideRecord();
      recordScene.setArm(true);
      syncRecordVisualState();
    };

    const pointerOnDisc = (event) => {
      const box = portrait.getBoundingClientRect();
      // The full lean is reached a little inside the rim, where a pointer on a round record can still be.
      const reach = Math.max(1, box.width / 2) * 0.62;
      return { x: (event.clientX - box.left - box.width / 2) / reach, y: (event.clientY - box.top - box.height / 2) / reach };
    };

    const timeText = (seconds) => {
      const total = Math.floor(seconds);
      return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    };
    const showTrackStatus = (message = "") => {
      if (!trackStatus) return;
      trackStatus.textContent = message;
      trackStatus.hidden = !message;
    };

    // These two hidden clock labels sit in fixed-width tabular columns. Swapping
    // out their text nodes would make Duh rescan the whole page on every audio
    // tick and seek. Keep normal layout invalidation if a label changes width.
    const writeTrackTime = (label, value) => {
      if (!label || label.textContent === value) return;
      const text = label.firstChild;
      if (text?.nodeType === Node.TEXT_NODE && !text.nextSibling && text.length === value.length) text.data = value;
      else label.textContent = value;
    };

    const syncTrackPosition = () => {
      if (!trackElement || !trackSeek) return;
      const { track } = getCurrentRecord();
      const loaded = trackElement.getAttribute("src") === track.source;
      const duration = loaded && Number.isFinite(trackElement.duration) ? trackElement.duration : track.seconds;
      const current = pendingSeek ?? (loaded ? trackElement.currentTime : 0);
      const elapsed = Math.max(0, Math.min(duration, current));
      trackSeek.disabled = !track.source || !duration;
      trackSeek.max = duration;
      trackSeek.value = elapsed;
      trackSeek.setAttribute("aria-valuetext", `${timeText(elapsed)} of ${timeText(duration)}`);
      writeTrackTime(trackElapsed, timeText(elapsed));
      writeTrackTime(trackDuration, timeText(duration));
    };

    const prepareTrack = () => {
      const { track } = getCurrentRecord();
      if (!trackElement || !track.source) return false;
      trackElement.dataset.title = track.title;
      if (trackElement.getAttribute("src") !== track.source) trackElement.src = track.source;
      return true;
    };

    const stopTrack = () => {
      playAttempt += 1;
      playRequested = false;
      replacingTrack = false;
      trackElement?.pause();
      if (trackElement) window.siteSound?.detachMediaElement?.(trackElement);
    };

    const applyTrackSeek = () => {
      if (pendingSeek === null || !trackElement?.readyState) return;
      const duration = Number.isFinite(trackElement.duration) ? trackElement.duration : getCurrentRecord().track.seconds;
      trackElement.currentTime = Math.min(pendingSeek, duration);
      pendingSeek = null;
    };

    const playTrack = async (trusted) => {
      if (!recordDeskVisible() || !prepareTrack()) return;
      const attempt = ++playAttempt;
      playRequested = true;
      showTrackStatus();
      try {
        if (trusted) {
          sharedAttachment = window.siteSound?.attachMediaElement?.(trackElement);
          // Start the recording in the click's own task, so every browser counts it as the visitor's
          // gesture; the site's sound graph takes the element over once it is ready (or pauses it,
          // and failTrack explains, if sound cannot start).
          if (sharedAttachment && trackElement.paused) {
            if (trackElement.ended) trackElement.currentTime = 0;
            applyTrackSeek();
            trackElement.play()?.catch?.(() => {});
          }
        }
        const attached = await sharedAttachment;
        if (attempt !== playAttempt || !recordDeskVisible() || document.hidden) return;
        if (!attached) {
          failTrack("Sound is unavailable. Try Play again.");
          return;
        }
        if (trackElement.ended) trackElement.currentTime = 0;
        applyTrackSeek();
        await trackElement.play();
      } catch {
        if (attempt === playAttempt) failTrack("This recording could not play. Try Play again.");
      }
    };

    const cancelPendingRecordAdvance = () => {
      recordIntentRevision += 1;
      if (pendingRecordAdvance) window.clearTimeout(pendingRecordAdvance);
      pendingRecordAdvance = 0;
    };

    const syncDroppedRecordsToDesk = (options = {}) => {
      deskScene.setDroppedRecords(droppedRecordOrder, options);
      if (stage) stage.setAttribute("data-dropped-records", droppedRecordOrder.join(","));
    };

    const markRecordDropped = (index, options = {}) => {
      if (!droppedRecords.has(index)) {
        droppedRecords.add(index);
        droppedRecordOrder.push(index);
      }
      if (stage) stage.setAttribute("data-dropped-records", droppedRecordOrder.join(","));
      if (options.syncDesk !== false) {
        syncDroppedRecordsToDesk({ animate: options.animate3D, focusIndex: index });
      }
    };

    const getNextUndroppedRecordIndex = (fromIndex = recordIndex) => {
      if (droppedRecords.size >= records.length) return fromIndex;
      for (let offset = 1; offset <= records.length; offset += 1) {
        const nextIndex = (fromIndex + offset) % records.length;
        if (!droppedRecords.has(nextIndex)) return nextIndex;
      }
      return fromIndex;
    };

    const clearDroppedRecordCards = () => {
      closeActiveCard({ bringToTop: false });
      droppedRecords.clear();
      droppedRecordOrder.splice(0, droppedRecordOrder.length);
      if (pile) {
        pile.querySelectorAll("[data-home-record-card]").forEach((card) => card.remove());
        pile.classList.remove("has-ground-shadow");
      }
    };

    const replayAllDroppedRecordCards = (options = {}) => {
      if (!pile || droppedRecords.size < records.length) return false;
      cancelPendingRecordAdvance();
      clearDroppedRecordCards();
      pile.hidden = false;

      records.forEach((record, index) => {
        recordDropSequence += 1;
        markRecordDropped(index, { syncDesk: false });
        const card = createRecordCard(record, index, recordDropSequence);
        if (!reduceMotion) card.style.animationDelay = `${index * 80}ms`;
        pile.appendChild(card);
        const clearDropState = () => {
          card.classList.remove("is-dropping");
          card.style.removeProperty("animation-delay");
        };
        if (reduceMotion) {
          clearDropState();
        } else {
          card.addEventListener("animationend", clearDropState, { once: true });
          window.setTimeout(clearDropState, 1080 + index * 80);
        }
      });
      ensureRecordHalo(reduceMotion ? 0 : 600);

      syncDroppedRecordsToDesk({ animate: options.animate3D, focusIndex: records.length - 1 });
      reflowRecordCards();
      syncPileState();
      return true;
    };

    const setDeskMode = (mode, userInitiated = false) => {
      if (mode !== "3d") {
        const lockedUntil = Number(deskSceneElement?.getAttribute("data-desk-mode-lock-until") || 0);
        if (lockedUntil && Date.now() < lockedUntil) return;
        if (window.location.hash === "#home-3d") {
          history.replaceState(history.state, "", window.location.pathname + window.location.search);
        }
      }
      if (userInitiated) {
        cancelPendingRecordAdvance();
        try {
          sessionStorage.setItem("sirui-scene-mode", mode);
        } catch {
          /* Session storage is optional. */
        }
      }
      const is3D = mode === "3d";
      if (is3D && deskWelcome && deskWelcome.textContent !== greeting) deskWelcome.textContent = greeting;
      if (stage) {
        stage.classList.toggle("is-desk-3d", is3D);
        stage.setAttribute("data-desk-mode", is3D ? "3d" : "2d");
      }
      if (is3D) {
        // The 3D mechanism keeps its shared rotation. Only the 2D recording pauses.
        stopTrack();
        isPointerOverRecordPlayer = false;
        dismissRecordHover = false;
        hideDisc();
        setRecordPlayerOpen(false);
      } else {
        isSpinning = Boolean(trackElement && !trackElement.paused && !trackElement.ended);
        updateSpinState();
      }
      recordPlayer.inert = is3D;
      if (deskControls) {
        deskControls.setAttribute("aria-hidden", String(!is3D));
      }
      deskControlItems.forEach((control) => {
        if (is3D) {
          control.removeAttribute("tabindex");
        } else {
          control.setAttribute("tabindex", "-1");
        }
      });
      deskModeButtons.forEach((button) => {
        const isActive = button.getAttribute("data-home-desk-mode") === mode;
        button.setAttribute("aria-pressed", String(isActive));
      });
      deskScene.setVisible(is3D);
      recordScene.setVisible(!is3D && (isRecordEngaged || isSpinning));
      if (is3D) syncDroppedRecordsToDesk({ immediate: true });
    };

    const syncPileState = () => {
      if (!pile) return;
      const cardCount = pile.querySelectorAll("[data-home-record-card]").length;
      const hasHalo = Boolean(pile.querySelector("[data-home-record-halo]"));
      pile.hidden = cardCount === 0;
      pile.classList.toggle("has-cards", cardCount > 0);
      pile.classList.toggle("has-halo", hasHalo);
      pile.setAttribute("data-card-count", String(cardCount));
      if (cardCount === 0) {
        pile.style.removeProperty("--record-card-pile-height");
        pile.classList.remove("has-ground-shadow");
      }
      if (stage) stage.setAttribute("data-record-card-count", String(cardCount));
    };

    const syncRecordVisualState = () => {
      const isPausedRecord = isRecordEngaged && !isSpinning;
      const isActive = isRecordEngaged || isSpinning || isPreviewing;
      portrait.classList.toggle("is-paused-record", isPausedRecord);
      portrait.classList.toggle("is-playing", isSpinning);
      portrait.classList.toggle("is-vinyl-mode", isRecordEngaged || isSpinning || isOnPlatter || isDiscPreview);
      // "disc": beat 1, the record shown in the portrait's place before anything plays.
      portrait.setAttribute(
        "data-record-visual",
        isPausedRecord ? "paused" : isSpinning ? "spinning" : isPreviewing ? "preview" : isOnPlatter ? "platter" : isDiscPreview ? "disc" : "portrait"
      );
      if (stage) stage.setAttribute("data-record-active", String(isActive));
      syncOpenerLabel();
    };

    // The record itself is the play button: its name says what a press does now.
    const syncOpenerLabel = () => {
      const title = getCurrentRecord().track.title;
      recordOpener.setAttribute("aria-label", `${!recordConsole.hidden && isSpinning ? "Pause" : "Play"} ${title}`);
    };

    const setPreviewing = (nextPreviewing) => {
      isPreviewing = nextPreviewing;
      portrait.classList.toggle("is-previewing", isPreviewing);
      syncRecordVisualState();
    };

    const syncRecordControls = (record) => {
      const title = document.querySelector("[data-home-record-title]");
      const source = document.querySelector("[data-home-record-source]");
      if (title) title.textContent = record.title;
      if (trackTitle) trackTitle.textContent = record.track.title;
      syncTrackCover(record.track);
      if (trackElement) trackElement.dataset.title = record.track.title;
      if (source) {
        source.href = record.source || "#";
        source.hidden = !record.source;
        source.setAttribute("aria-label", `${record.title} artwork source`);
      }
      if (spinButton) {
        spinButton.disabled = !record.track.source;
        spinButton.setAttribute("aria-label", `${isSpinning ? "Pause" : "Play"} ${record.track.title}`);
      }
      syncOpenerLabel();
      if (deskPreviousButton) deskPreviousButton.setAttribute("aria-label", `Previous meme record from ${record.title}`);
      if (deskNextButton) deskNextButton.setAttribute("aria-label", `Next meme record from ${record.title}`);
      if (deskSpinButton) {
        deskSpinButton.setAttribute("aria-label", isSpinning ? `Pause ${record.title} meme record` : `Spin ${record.title} meme record`);
      }
      syncTrackPosition();
    };

    const syncRecordTheme = (tone) => {
      portrait.setAttribute("data-record-tone", tone);
      if (stage) stage.setAttribute("data-record-tone", tone);
    };

    const selectRecord = (nextIndex) => {
      const normalizedIndex = (nextIndex + records.length) % records.length;
      const changed = normalizedIndex !== recordIndex;
      const carry = changed && recordDeskVisible() && playRequested && Boolean(records[normalizedIndex].track.source);
      if (changed && trackElement) {
        playAttempt += 1;
        playRequested = carry;
        replacingTrack = carry && isSpinning;
        pendingSeek = null;
        if (trackElement.hasAttribute("src")) {
          trackElement.pause();
          trackElement.removeAttribute("src");
          trackElement.load();
        }
        trackElement.preload = "none";
        showTrackStatus();
      }
      recordIndex = normalizedIndex;
      const record = records[recordIndex];
      syncRecordControls(record);
      syncRecordTheme(record.tone);
      deskScene.setActiveRecord(recordIndex);
      if (carry) playTrack(false);
      return { image: preloadedRecords[recordIndex], record };
    };

    const showRecord = async (nextIndex, options = {}) => {
      const showVinyl = options.vinyl ?? (isRecordEngaged || isSpinning || isOnPlatter || isDiscPreview);
      const ticket = ++imageTicket;
      const { image, record } = selectRecord(nextIndex);
      portrait.style.setProperty("--record-image", `url("${record.src}")`);
      hoverLayer.style.backgroundImage = `url("${record.src}")`;
      recordScene.setRecord(record);
      recordScene.setVisible(stage?.dataset.deskMode !== "3d" && showVinyl);

      if (showVinyl) {
        setPreviewing(false);
        hoverLayer.classList.remove("is-visible");
        portrait.classList.remove("is-vinyl-preview");
        portrait.classList.add("is-vinyl-mode");
      } else {
        portrait.classList.remove("is-vinyl-mode");
        portrait.classList.add("is-vinyl-preview");
      }

      window.requestAnimationFrame(() => {
        if (ticket !== imageTicket) return;
        if (!showVinyl) {
          setPreviewing(true);
          hoverLayer.classList.add("is-visible");
        }
      });

      try {
        if (image.decode) await image.decode();
      } catch {
        // If decode fails, the browser can still attempt to paint the image.
      }

      if (ticket !== imageTicket) return;
    };

    const hideRecord = (force = false) => {
      if (!force && (isRecordEngaged || isSpinning)) return;
      imageTicket += 1;
      setPreviewing(false);
      portrait.classList.remove("is-vinyl-preview");
      portrait.classList.remove("is-vinyl-mode");
      portrait.style.removeProperty("--record-image");
      if (recordFallbackArt) recordFallbackArt.style.removeProperty("background-image");
      recordScene.setVisible(false);
      hoverLayer.classList.remove("is-visible");
    };

    const updateSpinState = () => {
      const record = getCurrentRecord();
      portrait.classList.toggle("is-playing", isSpinning);
      portrait.classList.toggle("is-vinyl-mode", isRecordEngaged || isSpinning || isOnPlatter || isDiscPreview);
      if (spinButton) {
        spinButton.classList.toggle("is-playing", isSpinning);
        spinButton.setAttribute("aria-pressed", String(isSpinning));
        spinButton.setAttribute("aria-label", `${isSpinning ? "Pause" : "Play"} ${record.track.title}`);
      }
      if (deskSpinButton) {
        deskSpinButton.classList.toggle("is-playing", isSpinning);
        deskSpinButton.setAttribute("aria-pressed", String(isSpinning));
        deskSpinButton.setAttribute("aria-label", isSpinning ? `Pause ${record.title} meme record` : `Spin ${record.title} meme record`);
        deskSpinButton.setAttribute("title", isSpinning ? "Pause meme record" : "Spin meme record");
      }
      recordScene.setPlaying(isSpinning);
      deskScene.setSpinning(isSpinning);
      syncRecordVisualState();
    };

    const startRecord = async () => {
      cancelPendingRecordAdvance();
      isRecordEngaged = true;
      isSpinning = true;
      updateSpinState();
      await showRecord(recordIndex, { vinyl: true });
    };

    const pauseRecord = () => {
      cancelPendingRecordAdvance();
      isRecordEngaged = true;
      isSpinning = false;
      updateSpinState();
      showRecord(recordIndex, { vinyl: true });
    };

    const failTrack = (message) => {
      stopTrack();
      if (isSpinning && recordDeskVisible()) pauseRecord();
      showTrackStatus(message);
    };

    trackSeek?.addEventListener("input", () => {
      if (!recordDeskVisible() || !trackElement) return;
      pendingSeek = trackSeek.valueAsNumber;
      trackElement.preload = "metadata";
      if (prepareTrack()) applyTrackSeek();
      syncTrackPosition();
    });
    trackElement?.addEventListener("loadedmetadata", () => {
      if (trackElement.getAttribute("src") !== getCurrentRecord().track.source) return;
      applyTrackSeek();
      syncTrackPosition();
    });
    for (const event of ["timeupdate", "durationchange", "seeked"]) {
      trackElement?.addEventListener(event, syncTrackPosition);
    }
    trackElement?.addEventListener("playing", () => {
      if (!recordDeskVisible() || !playRequested || document.hidden) {
        trackElement.pause();
        return;
      }
      replacingTrack = false;
      if (!isSpinning) startRecord();
    });
    trackElement?.addEventListener("pause", () => {
      if (!recordDeskVisible() || !trackElement.paused || replacingTrack) return;
      stopTrack();
      if (isSpinning) pauseRecord();
      syncTrackPosition();
    });
    trackElement?.addEventListener("ended", () => {
      stopTrack();
      if (recordDeskVisible() && isSpinning) pauseRecord();
      syncTrackPosition();
    });
    trackElement?.addEventListener("error", () => {
      if (trackElement.error && recordDeskVisible() && trackElement.getAttribute("src") === getCurrentRecord().track.source) {
        failTrack("This recording could not load. Try Play again.");
      }
    });
    window.addEventListener("siteSoundChange", ({ detail }) => {
      if (typeof detail?.on !== "boolean") return;
      const turnedOff = sharedSoundOn && !detail.on;
      sharedSoundOn = detail.on;
      if (!turnedOff || !playRequested) return;
      stopTrack();
      if (recordDeskVisible() && isSpinning) pauseRecord();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && playRequested) stopTrack();
    });

    const toggleTrack = (event) => {
      if (!event.isTrusted) return;
      cancelPendingRecordAdvance();
      if (playRequested) {
        stopTrack();
        if (isSpinning) pauseRecord();
      } else {
        playTrack(true);
      }
    };

    const resetRecord = () => {
      cancelPendingRecordAdvance();
      stopTrack();
      isRecordEngaged = false;
      isSpinning = false;
      shakeCount = 0;
      portrait.classList.remove("is-dragging-record", "is-record-card-found", "is-vinyl-mode");
      portrait.removeAttribute("data-record-shakes");
      portrait.style.removeProperty("--record-drag-x");
      portrait.style.removeProperty("--record-drag-tilt");
      recordScene.setDrag(0, 0);
      updateSpinState();
      hideRecord(true);
    };

    const getRecordCardLayoutProfile = (isCompactPile) => ({
      baseHeight: isCompactPile ? 12.6 : 13.8,
      bottomPad: isCompactPile ? 0.9 : 1.05,
      projectedHeight: isCompactPile ? 6.3 : 7,
      projectedWidth: isCompactPile ? 12 : 13.2,
      zBase: 0.18,
      zStep: 0.02,
      slots: isCompactPile
        ? [
            { x: -1.58, y: 0.24, rotate: -3.8, tilt: 17, scale: 0.99 },
            { x: -0.54, y: 1.46, rotate: -1.3, tilt: 18, scale: 0.982 },
            { x: 0.56, y: 2.68, rotate: 1.6, tilt: 19, scale: 0.974 },
            { x: 1.62, y: 3.9, rotate: 4, tilt: 20, scale: 0.966 },
            { x: 0.08, y: 5.12, rotate: -0.8, tilt: 19, scale: 0.958 },
          ]
        : [
            { x: -3.02, y: 0.24, rotate: -4.4, tilt: 17, scale: 0.99 },
            { x: -1.02, y: 1.68, rotate: -1.6, tilt: 18, scale: 0.982 },
            { x: 1.02, y: 3.12, rotate: 1.9, tilt: 19, scale: 0.974 },
            { x: 3.04, y: 4.56, rotate: 4.6, tilt: 20, scale: 0.966 },
            { x: 0.12, y: 6, rotate: -0.9, tilt: 19, scale: 0.958 },
          ],
    });

    const createCardFootprint = (layout, profile) => {
      const width = profile.projectedWidth * layout.scale;
      const height = profile.projectedHeight * layout.scale;
      return {
        left: layout.x - width / 2,
        right: layout.x + width / 2,
        top: layout.y,
        bottom: layout.y + height,
      };
    };

    const buildRecordCardLayouts = (cardCount) => {
      const isCompactPile = compactPileQuery.matches;
      const profile = getRecordCardLayoutProfile(isCompactPile);
      const layouts = [];

      for (let visualOrder = 0; visualOrder < cardCount; visualOrder += 1) {
        const slot = profile.slots[visualOrder % profile.slots.length];
        const cycle = Math.floor(visualOrder / profile.slots.length);
        const side = visualOrder % 2 === 0 ? -1 : 1;
        const layout = {
          x: slot.x + side * cycle * (isCompactPile ? 0.22 : 0.3),
          y: slot.y + cycle * (isCompactPile ? 1.38 : 1.64),
          z: Math.max(0.16, profile.zBase - visualOrder * profile.zStep),
          rotate: slot.rotate,
          tilt: slot.tilt,
          scale: slot.scale,
          side,
        };
        layouts.push({ ...layout, footprint: createCardFootprint(layout, profile) });
      }

      const lastBottom = layouts.reduce((bottom, layout) => Math.max(bottom, layout.footprint.bottom), 0);
      const pileHeight = Math.max(profile.baseHeight, lastBottom + profile.bottomPad);
      return { layouts, pileHeight };
    };

    const setCardRestTransform = (card, layout, visualOrder, cardCount) => {
      const recordOrder = Number(card.getAttribute("data-record-index")) || 0;
      const isCompactPile = compactPileQuery.matches;
      const { x, y, z, side, tilt, scale } = layout;
      const rotate = layout.rotate + ((recordOrder % 3) - 1) * 0.28;
      const openX = x * 0.18;
      const openY = Math.max(isCompactPile ? -0.72 : -0.84, y - (isCompactPile ? 1.12 : 1.34));
      const openZ = z + (isCompactPile ? 1.08 : 1.28);
      card.style.setProperty(
        "--card-drop-start",
        `translate3d(${(x * 0.08).toFixed(2)}rem, -3.82rem, 1.18rem) rotateZ(${(side * -5.2).toFixed(2)}deg) rotateX(24deg) rotateY(${(side * 2.8).toFixed(2)}deg) scale(0.9)`
      );
      card.style.setProperty(
        "--card-drop-mid",
        `translate3d(${(x * 0.52).toFixed(2)}rem, ${(y - 1.28).toFixed(2)}rem, 0.58rem) rotateZ(${(rotate + side * 2.2).toFixed(2)}deg) rotateX(${Math.max(8, tilt - 7).toFixed(2)}deg) rotateY(${(side * -0.8).toFixed(2)}deg) scale(${Math.min(0.984, scale + 0.006).toFixed(3)})`
      );
      card.style.setProperty(
        "--card-rest-transform",
        `translate3d(${x.toFixed(2)}rem, ${y.toFixed(2)}rem, ${z.toFixed(2)}rem) rotateZ(${rotate.toFixed(2)}deg) rotateX(${tilt.toFixed(2)}deg) rotateY(${(side * -0.52).toFixed(2)}deg) scale(${scale.toFixed(3)})`
      );
      card.style.setProperty(
        "--card-open-transform",
        `translate3d(${openX.toFixed(2)}rem, ${openY.toFixed(2)}rem, ${openZ.toFixed(2)}rem) rotateZ(${(rotate * 0.28).toFixed(2)}deg) rotateX(3.5deg) rotateY(${(side * -1.2).toFixed(2)}deg) scale(${Math.min(1.034, scale + 0.026).toFixed(3)})`
      );
      card.style.setProperty(
        "--card-drop-impact",
        `translate3d(${(x + side * 0.09).toFixed(2)}rem, ${(y + 0.1).toFixed(2)}rem, ${Math.max(0.08, z - 0.08).toFixed(2)}rem) rotateZ(${(rotate + side * 0.24).toFixed(2)}deg) rotateX(${(tilt + 1.3).toFixed(2)}deg) rotateY(${(side * -0.44).toFixed(2)}deg) scale(${Math.min(1.006, scale + 0.006).toFixed(3)})`
      );
      card.style.setProperty(
        "--card-drop-bounce",
        `translate3d(${(x - side * 0.035).toFixed(2)}rem, ${(y - 0.015).toFixed(2)}rem, ${(z + 0.035).toFixed(2)}rem) rotateZ(${(rotate - side * 0.08).toFixed(2)}deg) rotateX(${(tilt - 0.28).toFixed(2)}deg) rotateY(${(side * -0.42).toFixed(2)}deg) scale(${Math.min(1.002, scale + 0.002).toFixed(3)})`
      );
      card.dataset.stackOrder = String(visualOrder);
      card.dataset.cardLaneY = y.toFixed(2);
      card.style.zIndex = card.classList.contains("is-open") ? "80" : String(40 + Math.max(0, cardCount - visualOrder));
    };

    const reflowRecordCards = () => {
      if (!pile) return;
      const cards = Array.from(pile.querySelectorAll("[data-home-record-card]")).sort((first, second) => {
        const firstOrder = Number(first.dataset.dropSequence) || 0;
        const secondOrder = Number(second.dataset.dropSequence) || 0;
        return firstOrder - secondOrder;
      });
      const cardLayout = buildRecordCardLayouts(cards.length);
      pile.style.setProperty("--record-card-pile-height", `${cardLayout.pileHeight.toFixed(2)}rem`);
      cards.forEach((card, chronologicalOrder) => {
        const visualOrder = cards.length - 1 - chronologicalOrder;
        setCardRestTransform(card, cardLayout.layouts[visualOrder], visualOrder, cards.length);
      });
      syncPileState();
    };

    const scheduleRecordCardReflow = () => {
      if (reflowRecordCardsFrame) window.cancelAnimationFrame(reflowRecordCardsFrame);
      reflowRecordCardsFrame = window.requestAnimationFrame(() => {
        reflowRecordCardsFrame = 0;
        reflowRecordCards();
      });
    };

    const closeActiveCard = (options = {}) => {
      if (!activeCard) return;
      const card = activeCard;
      card.classList.remove("is-open");
      card.setAttribute("aria-expanded", "false");
      if (options.bringToTop !== false) {
        recordDropSequence += 1;
        card.dataset.dropSequence = String(recordDropSequence);
        card.classList.add("is-settling");
        window.setTimeout(() => card.classList.remove("is-settling"), reduceMotion ? 0 : 560);
      }
      activeCard = null;
      if (pile) pile.classList.remove("is-viewing-card");
      reflowRecordCards();
    };

    const openRecordCard = (card) => {
      cancelPendingRecordAdvance();
      if (activeCard && activeCard !== card) closeActiveCard();
      activeCard = card;
      card.classList.add("is-open");
      card.setAttribute("aria-expanded", "true");
      card.style.zIndex = "80";
      if (pile) pile.classList.add("is-viewing-card");
    };

    const pickRecordCardFromPoint = (clientX, clientY) => {
      if (!pile) return null;
      const cards = Array.from(pile.querySelectorAll("[data-home-record-card]")).sort((first, second) => {
        const firstZ = Number.parseInt(window.getComputedStyle(first).zIndex, 10) || 0;
        const secondZ = Number.parseInt(window.getComputedStyle(second).zIndex, 10) || 0;
        const firstOrder = Number(first.dataset.stackOrder) || 0;
        const secondOrder = Number(second.dataset.stackOrder) || 0;
        return secondZ - firstZ || secondOrder - firstOrder;
      });
      return (
        cards.find((card) => {
          const rect = card.getBoundingClientRect();
          return clientX >= rect.left - 8 && clientX <= rect.right + 8 && clientY >= rect.top - 8 && clientY <= rect.bottom + 8;
        }) || null
      );
    };

    const ensureRecordHalo = (delay = 0) => {
      if (!pile) return;
      if (pile.classList.contains("has-ground-shadow")) return;
      const showGroundShadow = () => {
        if (pile.querySelector("[data-home-record-card]")) pile.classList.add("has-ground-shadow");
      };
      if (delay > 0 && !reduceMotion) {
        window.setTimeout(showGroundShadow, delay);
      } else {
        showGroundShadow();
      }
    };

    const createRecordCard = (record, index, dropSequence) => {
      const card = document.createElement("article");
      const dropSide = index % 2 === 0 ? -1 : 1;
      card.className = "home-record-card is-dropping";
      card.tabIndex = 0;
      card.dataset.homeRecordCard = String(index);
      card.dataset.dropSequence = String(dropSequence);
      card.setAttribute("data-record-index", String(index));
      card.setAttribute("data-record-tone", record.tone || "");
      card.setAttribute("aria-expanded", "false");
      card.setAttribute("aria-label", `${record.title} by ${record.artist}`);
      card.style.setProperty(
        "--card-drop-start",
        `translate3d(${(dropSide * 1.18).toFixed(2)}rem, -3.62rem, 2.2rem) rotateZ(${(dropSide * -6.2).toFixed(2)}deg) rotateX(30deg) rotateY(${(dropSide * 4.2).toFixed(2)}deg) scale(0.86)`
      );
      card.style.setProperty(
        "--card-drop-mid",
        `translate3d(${(dropSide * -0.3).toFixed(2)}rem, -1.34rem, 1.16rem) rotateZ(${(dropSide * 3.8).toFixed(2)}deg) rotateX(47deg) rotateY(${(dropSide * -2.2).toFixed(2)}deg) scale(0.95)`
      );

      const cover = document.createElement("span");
      cover.className = "home-record-card-cover";
      cover.setAttribute("aria-hidden", "true");
      // Fetch only the discovered jacket. The vinyl art stays visible on a slow or failed request.
      cover.style.backgroundImage = `url("${record.cover}"), url("${record.src}")`;

      const body = document.createElement("span");
      body.className = "home-record-card-body";

      const eyebrow = document.createElement("span");
      eyebrow.className = "home-record-card-eyebrow";
      eyebrow.textContent = "found in the album shake";

      const title = document.createElement("strong");
      title.textContent = record.title;

      const artist = document.createElement("em");
      artist.textContent = record.artist;

      body.append(eyebrow, title, artist);

      if (record.source) {
        const source = document.createElement("a");
        source.className = "home-record-card-link";
        source.href = record.source;
        source.target = "_blank";
        source.rel = "noopener noreferrer";
        source.textContent = "Listen on Spotify";
        source.addEventListener("click", (event) => event.stopPropagation());
        body.append(source);
      }

      card.append(cover, body);
      card.addEventListener("click", (event) => {
        if (event.target.closest("a")) return;
        event.stopPropagation();
        openRecordCard(card);
      });
      card.addEventListener("keydown", (event) => {
        if (event.target !== card) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        openRecordCard(card);
      });

      return card;
    };

    const pulseAlreadyFound = () => {
      portrait.classList.add("is-record-card-found");
      recordScene.pulse();
      window.setTimeout(() => portrait.classList.remove("is-record-card-found"), 520);
    };

    const dropRecordCard = async (options = {}) => {
      const hasExplicitIndex = Number.isInteger(options.index);
      let targetIndex = hasExplicitIndex ? ((options.index % records.length) + records.length) % records.length : recordIndex;
      // A discovery gesture that lands before the carousel has advanced past the
      // record it just dropped moves on to the next unfound record instead of
      // reporting the current one as already found.
      if (!hasExplicitIndex && pendingRecordAdvance && droppedRecords.has(targetIndex)) {
        cancelPendingRecordAdvance();
        targetIndex = getNextUndroppedRecordIndex(targetIndex);
      }
      // Image decoding may finish after a visitor plays, skips or changes mode.
      // That discovery still earns its card, but cannot replace their selection.
      const intentRevision = recordIntentRevision;
      const canAutoAdvance = () =>
        intentRevision === recordIntentRevision && recordIndex === targetIndex && !isRecordEngaged && !isSpinning && stage?.dataset.deskMode === "2d";
      const record = records[targetIndex] || getCurrentRecord();
      const showVinyl = isRecordEngaged || isSpinning;
      if (options.reveal !== false) {
        await showRecord(targetIndex, { vinyl: showVinyl });
      }

      if (!pile || droppedRecords.has(targetIndex)) {
        pulseAlreadyFound();
        return;
      }

      closeActiveCard({ bringToTop: false });
      recordDropSequence += 1;
      markRecordDropped(targetIndex, { syncDesk: options.syncDesk !== false, animate3D: options.animate3D });
      const card = createRecordCard(record, targetIndex, recordDropSequence);
      pile.hidden = false;
      pile.appendChild(card);
      ensureRecordHalo(reduceMotion ? 0 : 600);
      reflowRecordCards();

      const clearDropState = () => card.classList.remove("is-dropping");
      if (reduceMotion) {
        clearDropState();
      } else {
        card.addEventListener("animationend", clearDropState, { once: true });
        window.setTimeout(clearDropState, 1080);
      }

      if (options.autoAdvance !== false && options.reveal !== false && canAutoAdvance()) {
        const nextIndex = getNextUndroppedRecordIndex(targetIndex);
        if (nextIndex !== targetIndex) {
          if (pendingRecordAdvance) window.clearTimeout(pendingRecordAdvance);
          pendingRecordAdvance = window.setTimeout(
            () => {
              pendingRecordAdvance = 0;
              if (canAutoAdvance()) showRecord(nextIndex, { vinyl: false });
            },
            reduceMotion ? 0 : 460
          );
        }
      }
    };

    const advanceRecord = async (direction = 1) => {
      cancelPendingRecordAdvance();
      const nextIndex = recordIndex + direction;
      await showRecord(nextIndex);
    };

    const bindRecordNav = (button, direction) => {
      if (!button) return;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        advanceRecord(direction);
      });
    };

    const toggleRecordPlayback = () => {
      if (isSpinning) {
        pauseRecord();
      } else {
        startRecord();
      }
    };

    deskScene.setCallbacks({
      selectRecord(index) {
        cancelPendingRecordAdvance();
        isRecordEngaged = true;
        showRecord(index, { vinyl: true });
        syncRecordVisualState();
      },
      playRecord(index) {
        cancelPendingRecordAdvance();
        selectRecord(index);
        isRecordEngaged = true;
        isSpinning = true;
        updateSpinState();
        showRecord(recordIndex, { vinyl: true });
      },
      dropRecord(index) {
        dropRecordCard({ index, reveal: false, syncDesk: false, autoAdvance: false });
      },
      toggleSpin: toggleRecordPlayback,
      openArtifact(url) {
        if (!url) return;
        if (new URL(url, document.baseURI).origin === location.origin) rememberRoom("study");
        window.location.href = url;
      },
    });

    const endShakeGesture = () => {
      if (activePointerId === null) return;
      activePointerId = null;
      shakeShouldReplayAllRecords = false;
      lastShakeDirection = 0;
      portrait.classList.remove("is-dragging-record");
      portrait.removeAttribute("data-record-shakes");
      portrait.style.removeProperty("--record-drag-x");
      portrait.style.removeProperty("--record-drag-tilt");
      recordScene.setDrag(0, 0);
      if (shakeSuppressionTimer) window.clearTimeout(shakeSuppressionTimer);
      if (suppressNextPlayerClick) {
        shakeSuppressionTimer = window.setTimeout(() => {
          suppressNextPlayerClick = false;
          shakeSuppressionTimer = 0;
        }, 420);
      }
    };

    const startShakeGesture = (event) => {
      if (!window.PointerEvent || (event.pointerType === "mouse" && event.button !== 0)) return;
      const gestureTarget = event.target.closest("[data-home-record-open]") || portrait;
      if (event.target.closest("button, a") && gestureTarget === portrait) return;

      activePointerId = event.pointerId;
      gestureStartX = event.clientX;
      gestureStartY = event.clientY;
      lastShakeX = event.clientX;
      lastShakeDirection = 0;
      shakeCount = 0;
      shakeShouldReplayAllRecords = droppedRecords.size >= records.length;
      if (event.isTrusted) gestureTarget.setPointerCapture?.(activePointerId);
    };

    const updateShakeGesture = (event) => {
      if (activePointerId !== event.pointerId) return;

      const totalX = event.clientX - gestureStartX;
      const totalY = event.clientY - gestureStartY;
      if (Math.abs(totalX) < 10 && Math.abs(totalY) < 10) return;
      if (Math.abs(totalY) > Math.abs(totalX) * 1.35) return;
      // Discovering a card starts after horizontal movement, leaving taps
      // available to open the player and vertical movement for page scrolling.
      if (!portrait.classList.contains("is-dragging-record")) {
        if (droppedRecords.size >= records.length) {
          selectRecord(0);
        } else if (droppedRecords.has(recordIndex)) {
          selectRecord(getNextUndroppedRecordIndex(recordIndex));
        }
        showRecord(recordIndex, { vinyl: isRecordEngaged || isSpinning });
        portrait.classList.add("is-dragging-record");
      }
      suppressNextPlayerClick = true;

      const dragX = Math.max(-18, Math.min(18, totalX * 0.16));
      const dragTilt = Math.max(-10, Math.min(10, totalX * 0.14));
      portrait.style.setProperty("--record-drag-x", `${dragX.toFixed(2)}px`);
      portrait.style.setProperty("--record-drag-tilt", `${dragTilt.toFixed(2)}deg`);
      recordScene.setDrag(dragX, dragTilt);

      const segmentX = event.clientX - lastShakeX;
      if (Math.abs(segmentX) >= 20) {
        const direction = Math.sign(segmentX);
        if (lastShakeDirection && direction !== lastShakeDirection) {
          shakeCount += 1;
          portrait.setAttribute("data-record-shakes", String(Math.min(shakeCount, 3)));
          if (shakeCount >= 3) {
            if (shakeShouldReplayAllRecords) {
              replayAllDroppedRecordCards({ animate3D: true });
            } else {
              dropRecordCard({ animate3D: true });
            }
            endShakeGesture();
            event.preventDefault();
            return;
          }
        }
        lastShakeDirection = direction;
        lastShakeX = event.clientX;
      }

      event.preventDefault();
    };

    selectRecord(0);
    let initialDeskMode = "2d";
    try {
      const savedMode = window.siteArt?.followingSiteLink && sessionStorage.getItem("sirui-scene-mode");
      if (["2d", "3d"].includes(savedMode)) initialDeskMode = savedMode;
      else sessionStorage.removeItem("sirui-scene-mode");
    } catch {
      /* The portrait is the default when storage is unavailable. */
    }
    stage?.addEventListener("home-scene-unavailable", () => {
      // The scene's own status and controls disappear with it. Keep the
      // explanation beside the switch and don't reopen a failed view on return.
      const wasOpen = stage.dataset.deskMode === "3d";
      const returnFocus = wasOpen && stage.contains(document.activeElement);
      if (wasOpen) {
        deskSceneElement?.removeAttribute("data-desk-mode-lock-until");
        setDeskMode("2d", true);
        if (deskWelcome) deskWelcome.textContent = "3D stopped. Try again.";
      }
      deskScene.dispose();
      if (returnFocus) stage.querySelector('[data-home-desk-mode="3d"]')?.focus({ preventScroll: true });
    });
    offerHomeHints(
      deskModeButtons.find((button) => button.dataset.homeDeskMode === "3d"),
      deskScene
    );
    // A visit to a craft or a paper belongs to this history entry. Opening another tab,
    // a fresh visit or a reload should not summon a 3D room. On a live
    // back/forward-cache restore the original camera already survives.
    const takeRoom = () => {
      const { coastalRoom, ...other } = history.state || {};
      if (!coastalRoom) return null;
      try {
        history.replaceState(other, "");
      } catch {
        return null;
      }
      return coastalRoom;
    };
    function rememberRoom(room) {
      if (!room || stage?.dataset.deskMode !== "3d") return;
      try {
        history.replaceState({ ...history.state, coastalRoom: room }, "");
      } catch {
        /* Navigation still works. */
      }
    }
    document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = event.target.closest?.("a[href]");
      if (!a || (a.target && a.target !== "_self") || a.origin !== location.origin || a.hasAttribute("download")) return;
      const paper = a.closest("[data-world-papers], [data-world-open-paper]");
      rememberRoom(paper ? "study" : a.closest("[data-world-craft]")?.dataset.worldCraft);
    });
    const backTo = takeRoom();
    if (backTo && deskSceneElement && performance.getEntriesByType("navigation")[0]?.type === "back_forward") {
      initialDeskMode = "3d";
      const observer = new MutationObserver(() => {
        if (stage.dataset.deskMode !== "3d" || deskSceneElement.dataset.sceneState === "failed") return observer.disconnect();
        if (deskSceneElement.dataset.sceneState !== "ready") return;
        observer.disconnect();
        // Use the same lazy detail loader as the Rooms menu.
        const cell = [...document.querySelectorAll("[data-world-destination]")].find((b) => b.dataset.worldDestination === backTo);
        if (!cell) return;
        cell.click();
        deskSceneElement.dispatchEvent(new Event("coastal:restore-room"));
      });
      observer.observe(stage, { attributes: true, attributeFilter: ["data-desk-mode"] });
      observer.observe(deskSceneElement, { attributes: true, attributeFilter: ["data-scene-state"] });
    }
    // A project link can open the house directly without changing the default for later visits.
    setDeskMode(window.location.hash === "#home-3d" ? "3d" : initialDeskMode);
    window.addEventListener("hashchange", () => {
      if (window.location.hash === "#home-3d") setDeskMode("3d");
    });
    // Keep a canceled mode press from becoming an outside-player dismissal.
    // A subsequent pointer gesture always starts with its own origin.
    document.addEventListener(
      "pointerdown",
      () => {
        deskModePointerTarget = null;
      },
      true
    );
    document.addEventListener(
      "pointercancel",
      () => {
        deskModePointerTarget = null;
      },
      true
    );
    deskModeButtons.forEach((button) => {
      button.addEventListener(
        "pointerdown",
        (event) => {
          deskModePointerTarget = event.currentTarget;
        },
        true
      );
      button.addEventListener("click", (event) => {
        if (event.defaultPrevented) return;
        if (event.detail !== 0 && deskModePointerTarget !== event.currentTarget) {
          deskModePointerTarget = null;
          return;
        }
        deskModePointerTarget = null;
        setDeskMode(button.getAttribute("data-home-desk-mode") || "2d", true);
      });
    });
    if (deskControls) {
      deskControls.addEventListener("click", (event) => event.stopPropagation());
    }
    if (deskPreviousButton) {
      deskPreviousButton.addEventListener("click", (event) => {
        event.stopPropagation();
        advanceRecord(-1);
      });
    }
    if (deskNextButton) {
      deskNextButton.addEventListener("click", (event) => {
        event.stopPropagation();
        advanceRecord(1);
      });
    }
    if (deskSpinButton) {
      deskSpinButton.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleRecordPlayback();
      });
    }
    if (deskResetButton) {
      deskResetButton.addEventListener("click", (event) => {
        event.stopPropagation();
        deskScene.resetView();
      });
    }
    syncRecordVisualState();
    syncPileState();
    syncRecordBeat();

    // Beat 0 to 1: a mouse resting on the portrait (hover intent, so passing over it does nothing),
    // keyboard focus, or a first tap. The open desk stays open when the pointer leaves it: it was
    // opened on purpose, and closes with Escape or a click elsewhere while nothing plays.
    const HOVER_INTENT_MS = 90;
    recordOpener.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      isPointerOverRecordPlayer = true;
      if (dismissRecordHover || !recordConsole.hidden || isDiscPreview) return;
      const aim = pointerOnDisc(event);
      window.clearTimeout(hoverIntentTimer);
      hoverIntentTimer = window.setTimeout(() => showDisc(aim), HOVER_INTENT_MS);
    });
    recordOpener.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || !recordConsole.hidden || activePointerId !== null) return;
      const aim = pointerOnDisc(event);
      if (isDiscPreview) discLean.aim(aim.x, aim.y);
      else if (hoverIntentTimer || dismissRecordHover) {
        dismissRecordHover = false;
        window.clearTimeout(hoverIntentTimer);
        hoverIntentTimer = window.setTimeout(() => showDisc(pointerOnDisc(event)), HOVER_INTENT_MS);
      }
    });
    recordOpener.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse") return;
      isPointerOverRecordPlayer = false;
      window.clearTimeout(hoverIntentTimer);
      hoverIntentTimer = 0;
      if (!recordConsole.hidden) return;
      if (recordOpener.matches(":focus-visible")) discLean.level();
      else hideDisc();
    });
    recordOpener.addEventListener("focus", () => {
      if (restoringRecordFocus || !recordOpener.matches(":focus-visible")) return;
      showDisc();
      discLean.level();
    });
    recordOpener.addEventListener("blur", () => {
      if (recordConsole.hidden && !isPointerOverRecordPlayer) hideDisc();
    });
    // Beat 1 to 2: a click on the record, Enter or Space, or a second tap. In that same trusted
    // gesture the music starts and the desk opens; on the open desk the record pauses and plays.
    recordOpener.addEventListener("click", (event) => {
      if (suppressNextPlayerClick && event.detail > 0) {
        suppressNextPlayerClick = false;
        if (shakeSuppressionTimer) {
          window.clearTimeout(shakeSuppressionTimer);
          shakeSuppressionTimer = 0;
        }
        return;
      }
      if (!recordConsole.hidden) {
        toggleTrack(event);
        return;
      }
      const touch = event.pointerType === "touch" || (event.detail > 0 && window.matchMedia("(hover: none)").matches);
      if (touch && !isDiscPreview) {
        showDisc();
        window.clearTimeout(touchPreviewTimer);
        touchPreviewTimer = window.setTimeout(() => {
          if (recordConsole.hidden) hideDisc();
        }, 5000);
        return;
      }
      window.clearTimeout(touchPreviewTimer);
      touchPreviewTimer = 0;
      setRecordPlayerOpen(true);
      if (event.isTrusted) playTrack(true);
      if (touch) recordConsole.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    });
    portrait.addEventListener("pointerdown", startShakeGesture);
    portrait.addEventListener("pointermove", updateShakeGesture);
    window.addEventListener("pointerup", endShakeGesture);
    window.addEventListener("pointercancel", endShakeGesture);

    if (pile) {
      pile.addEventListener("click", (event) => {
        if (event.target.closest("a, button, [data-home-record-card]")) return;
        const card = pickRecordCardFromPoint(event.clientX, event.clientY);
        if (!card) return;
        event.stopPropagation();
        openRecordCard(card);
      });
    }

    if (compactPileQuery.addEventListener) {
      compactPileQuery.addEventListener("change", scheduleRecordCardReflow);
    }

    spinButton.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleTrack(event);
    });

    recordPlayer.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      if ([recordOpener, spinButton].includes(event.target) && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        showDisc();
        advanceRecord(event.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (event.key.toLowerCase() !== "d" || stage?.dataset.deskMode !== "2d") return;
      event.preventDefault();
      if (droppedRecords.size >= records.length) {
        replayAllDroppedRecordCards({ animate3D: true });
      } else {
        dropRecordCard({ animate3D: true });
      }
    });

    // Closing pauses the record and lays the column flat again; the portrait returns.
    const closeRecordDesk = (options = {}) => {
      const wasOpen = !recordConsole.hidden;
      if (wasOpen) stopTrack();
      setRecordPlayerOpen(false, options);
      if (wasOpen || (!isSpinning && isRecordEngaged)) resetRecord();
      else hideRecord();
      hideDisc();
    };

    document.addEventListener("click", (event) => {
      const clickedInsidePlayer = recordPlayer.contains(event.target);
      const clickedInsideModeControl =
        deskModeButtons.some((button) => button.contains(event.target)) || (event.detail > 0 && Boolean(deskModePointerTarget));
      const clickedInsidePile = Boolean(pile && pile.contains(event.target));
      // A paused record still leaves a desk to play on. The click after
      // a captured throw belongs to the page companion, even over the mug.
      const clickedDeskTool = event.target instanceof Element && event.target.closest("[data-home-desk-mug], .duh-hit");
      deskModePointerTarget = null;

      if (activeCard && !clickedInsidePile) closeActiveCard();
      if (!clickedInsidePlayer && !clickedInsideModeControl && !clickedInsidePile && !clickedDeskTool) {
        // A record that is playing was asked for: the desk stays until it is paused or ends.
        if (!recordConsole.hidden && (isSpinning || playRequested)) return;
        closeRecordDesk();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (activeCard) {
        closeActiveCard();
      } else if (stage?.dataset.deskMode === "3d") {
        deskScene.resetView();
        deskControls?.querySelector('[data-home-desk-control="reset"]')?.focus({ preventScroll: true });
      } else if (!recordConsole.hidden) {
        event.preventDefault();
        closeRecordDesk({
          restoreFocus: recordPlayer.contains(document.activeElement) || document.activeElement?.matches("[data-home-desk-mug]"),
          dismissHover: true,
        });
      } else if (isDiscPreview) {
        hideDisc();
      }
    });

    bindRecordNav(previousButton, -1);
    bindRecordNav(nextButton, 1);

    window.addEventListener("pagehide", (event) => {
      cancelPendingRecordAdvance();
      stopTrack();
      if (event.persisted) {
        recordScene.setVisible(false);
        return;
      }
      resetRecord();
      recordScene.dispose();
      deskScene.dispose();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        takeRoom();
        syncRecordVisualState();
        recordScene.setVisible(stage?.dataset.deskMode !== "3d" && (isRecordEngaged || isSpinning));
      }
    });
    return true;
  };

  const setupClassicPortraitHover = () => {
    const images = splitAttribute("data-images", ",");
    if (!hoverLayer || images.length === 0) return;

    const preloaded = images.map((src) => {
      const image = new Image();
      image.src = src;
      return image;
    });
    let imageIndex = -1;
    let isHovering = false;

    const setHoverImage = async () => {
      isHovering = true;
      imageIndex = (imageIndex + 1) % images.length;
      const image = preloaded[imageIndex];
      try {
        if (image.decode) await image.decode();
      } catch {
        // If decode fails, the browser can still attempt to paint the image.
      }
      hoverLayer.style.backgroundImage = `url("${images[imageIndex]}")`;
      window.requestAnimationFrame(() => {
        if (isHovering) hoverLayer.classList.add("is-visible");
      });
    };

    portrait.addEventListener("mouseenter", setHoverImage);
    portrait.addEventListener("mouseleave", () => {
      isHovering = false;
      hoverLayer.classList.remove("is-visible");
    });
  };

  if (!setupRecordPortrait()) setupClassicPortraitHover();
})();
