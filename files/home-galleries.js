(function () {
	var GALLERIES = {
		gw: {
			speed: 5000,
			ratio: '4 / 3',
			images: [
				{ src: 'uploads/1-5-9-3-15933276-img-5629.jpg', caption: "Lecture @ GW's Science and Engineering Hall" },
				{ src: 'uploads/1-5-9-3-15933276-img-5802.jpg', caption: "First lecture of 2017, having some fun! @ GW's Bell Hall" },
				{ src: 'uploads/1-5-9-3-15933276-img-8589.jpg', caption: 'First day of the Fall 2016 semester!' }
			]
		},
		conferences: {
			speed: 4500,
			ratio: '4 / 3',
			images: [
				{ src: 'uploads/1-5-9-3-15933276-img-4295.jpg', caption: 'Presenting a TED-like talk on "Engineering Your Career" at Capital One\'s TechKnowLive event (2020)' },
				{ src: 'uploads/1-5-9-3-15933276-image-from-ios.jpg', caption: 'Moderating a panel on "The Future of Customer Experience" at Capital One\'s SECON (2019)' },
				{ src: 'uploads/1-5-9-3-15933276-img-0062.jpg', caption: 'Intro to Flutter @ DevFestDC Conference (2018)' },
				{ src: 'uploads/1-5-9-3-15933276-img-1662.jpg', caption: 'Intro to iOS Workshop @ Women in Tech (WIT) Conference (2017)' },
				{ src: 'uploads/1-5-9-3-15933276-img-0359.jpg', caption: 'Rapidly Prototyping Google Glass with WearScript @ Wearables & Things Conference (2014)' }
			]
		},
		techtalks: {
			speed: 4500,
			ratio: '4 / 3',
			images: [
				{ src: 'uploads/1-5-9-3-15933276-highres-482582598.jpg', caption: 'Intro to Flutter @ DCFlutter Meetup' },
				{ src: 'uploads/1-5-9-3-15933276-d49hnoxw0ai2vrm.jpg', caption: 'Machine Learning for Everyone @ Tech in Motion Meetup' },
				{ src: 'uploads/1-5-9-3-15933276-img-0560.jpg', caption: 'Quick Carl Overview @ USPTO' },
				{ src: 'uploads/1-5-9-3-15933276-img-2630.jpg', caption: 'Intro to Flutter @ Hackers@UVA' },
				{ src: 'uploads/1-5-9-3-15933276-img-3984.jpg', caption: '"Building apps to solve real world problems" @ the KID Museum\'s "App Day"' },
				{ src: 'uploads/1-5-9-3-15933276-img-4373.jpg', caption: 'TekFeuds iOS vs Android Debate' },
				{ src: 'uploads/1-5-9-3-15933276-btseu7jciaa8qph.jpg', caption: 'Android Wear @ Android+Glass Meetup' },
				{ src: 'uploads/1-5-9-3-15933276-bw4kdhwiuaaada0.jpg', caption: "Android Wear @ University of Michigan's MHacks Hackathon" }
			]
		},
		workshops: {
			speed: 4500,
			ratio: '4 / 3',
			images: [
				{ src: 'uploads/1-5-9-3-15933276-unknown.jpeg', caption: 'Intro to Android & Kotlin (2-hour) @ Disrupt the District Hackathon' },
				{ src: 'uploads/1-5-9-3-15933276-img-9737.jpg', caption: 'Intro to iOS Workshop (2-day) @ Capital One' },
				{ src: 'uploads/1-5-9-3-15933276-unknown-2_1.jpeg', caption: 'Intro to Bot Development using Dialogflow (2.5 hours) @ Software Summit' }
			]
		},
		vrar: {
			speed: 4500,
			ratio: '4 / 3',
			images: [
				{ src: 'uploads/1-5-9-3-15933276-62383714-10104985265165456-8713799541851160576-o_1.jpg', caption: 'Meta Quest' },
				{ src: 'uploads/1-5-9-3-15933276-img-9650_1.jpg', caption: 'Microsoft HoloLens' }
			]
		},
		genai: {
			speed: 5000,
			ratio: '4 / 5',
			images: [
				{ src: 'uploads/1-5-9-3-15933276-img-4784.jpg', caption: '' },
				{ src: 'uploads/1-5-9-3-15933276-img-4767.jpg', caption: '' }
			]
		}
	};

	function escapeHtml(s) {
		return String(s || '')
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	// Shared Lightbox for full-size viewing
	var lbState = { items: [], idx: 0 };
	var lbEl = null;

	function ensureLightbox() {
		if (lbEl) return lbEl;
		lbEl = document.createElement('div');
		lbEl.className = 'hg-lightbox';
		lbEl.setAttribute('role', 'dialog');
		lbEl.setAttribute('aria-modal', 'true');
		lbEl.setAttribute('aria-label', 'Photo gallery lightbox');
		lbEl.innerHTML =
			'<button type="button" class="hg-lb-close" aria-label="Close">&times;</button>' +
			'<button type="button" class="hg-lb-nav hg-lb-prev" aria-label="Previous photo">&#8249;</button>' +
			'<div class="hg-lb-stage">' +
				'<img class="hg-lb-img" src="" alt="" />' +
				'<div class="hg-lb-caption"></div>' +
			'</div>' +
			'<button type="button" class="hg-lb-nav hg-lb-next" aria-label="Next photo">&#8250;</button>';
		document.body.appendChild(lbEl);

		lbEl.querySelector('.hg-lb-close').addEventListener('click', closeLightbox);
		lbEl.querySelector('.hg-lb-prev').addEventListener('click', function () { stepLightbox(-1); });
		lbEl.querySelector('.hg-lb-next').addEventListener('click', function () { stepLightbox(1); });
		lbEl.addEventListener('click', function (e) {
			if (e.target === lbEl) closeLightbox();
		});
		document.addEventListener('keydown', function (e) {
			if (!lbEl.classList.contains('open')) return;
			if (e.key === 'Escape') closeLightbox();
			if (e.key === 'ArrowLeft') stepLightbox(-1);
			if (e.key === 'ArrowRight') stepLightbox(1);
		});
		return lbEl;
	}

	function renderLightbox() {
		if (!lbEl || !lbState.items.length) return;
		var item = lbState.items[lbState.idx];
		var img = lbEl.querySelector('.hg-lb-img');
		var cap = lbEl.querySelector('.hg-lb-caption');
		img.src = item.src;
		img.alt = item.caption || 'Gallery photo';
		cap.textContent = item.caption || '';
		cap.style.display = item.caption ? 'block' : 'none';
		var multi = lbState.items.length > 1;
		lbEl.querySelector('.hg-lb-prev').style.display = multi ? 'flex' : 'none';
		lbEl.querySelector('.hg-lb-next').style.display = multi ? 'flex' : 'none';
	}

	function openLightbox(items, startIdx) {
		ensureLightbox();
		lbState.items = items;
		lbState.idx = startIdx || 0;
		renderLightbox();
		lbEl.classList.add('open');
	}

	function closeLightbox() {
		if (lbEl) lbEl.classList.remove('open');
	}

	function stepLightbox(delta) {
		if (!lbState.items.length) return;
		lbState.idx = (lbState.idx + delta + lbState.items.length) % lbState.items.length;
		renderLightbox();
	}

	function initGalleries() {
		var nodes = document.querySelectorAll('.home-gallery[data-gallery]');
		if (!nodes.length) return;

		nodes.forEach(function (el) {
			var key = el.getAttribute('data-gallery');
			var cfg = GALLERIES[key];
			if (!cfg || !cfg.images.length) return;

			el.style.setProperty('--hg-ratio', cfg.ratio || '4 / 3');

			var slidesHtml = cfg.images.map(function (img, idx) {
				var capHtml = img.caption
					? '<div class="hg-caption">' + escapeHtml(img.caption) + '</div>'
					: '';
				return (
					'<div class="swiper-slide" data-slide-index="' + idx + '">' +
						'<img src="' + escapeHtml(img.src) + '" alt="' + escapeHtml(img.caption || 'Gallery photo') + '" loading="lazy" />' +
						capHtml +
					'</div>'
				);
			}).join('');

			el.innerHTML =
				'<div class="swiper-wrapper">' + slidesHtml + '</div>' +
				'<div class="swiper-pagination"></div>' +
				'<button type="button" class="swiper-button-prev" aria-label="Previous slide"></button>' +
				'<button type="button" class="swiper-button-next" aria-label="Next slide"></button>';

			if (window.Swiper) {
				var swiper = new window.Swiper(el, {
					loop: cfg.images.length > 1,
					speed: 550,
					grabCursor: true,
					autoplay: {
						delay: cfg.speed || 4500,
						disableOnInteraction: false,
						pauseOnMouseEnter: true
					},
					pagination: {
						el: el.querySelector('.swiper-pagination'),
						clickable: true
					},
					navigation: {
						nextEl: el.querySelector('.swiper-button-next'),
						prevEl: el.querySelector('.swiper-button-prev')
					},
					keyboard: {
						enabled: true,
						onlyInViewport: true
					}
				});

				el.addEventListener('click', function (e) {
					if (e.target.closest('.swiper-button-prev, .swiper-button-next, .swiper-pagination')) return;
					var slide = e.target.closest('.swiper-slide');
					if (!slide) return;
					var idx = parseInt(slide.getAttribute('data-slide-index'), 10);
					if (isNaN(idx)) idx = swiper.realIndex || 0;
					openLightbox(cfg.images, idx);
				});
			}
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', initGalleries);
	} else {
		initGalleries();
	}
})();
