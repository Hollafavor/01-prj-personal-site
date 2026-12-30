// Project filter on the home page.
// Each button has data-filter, and each card has data-category.
const filterButtons = document.querySelectorAll('.filter-button');
const projectCards = document.querySelectorAll('.project-card[data-category]');

filterButtons.forEach(function (button) {
	button.addEventListener('click', function () {
		const filter = button.dataset.filter;

		// Highlight the clicked button.
		filterButtons.forEach(function (b) {
			b.classList.toggle('is-active', b === button);
		});

		// Show matching cards and hide the rest.
		projectCards.forEach(function (card) {
			const show = filter === 'all' || card.dataset.category === filter;
			card.classList.toggle('is-hidden', !show);
		});
	});
});
