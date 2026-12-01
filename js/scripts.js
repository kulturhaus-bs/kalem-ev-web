window.addEventListener('DOMContentLoaded', event => {
    const navbarToggler = document.body.querySelector('.navbar-toggler');
    const responsiveNavItems = [].slice.call(
        document.querySelectorAll('#navbarResponsive .nav-link')
    );
    responsiveNavItems.map(function (responsiveNavItem) {
        responsiveNavItem.addEventListener('click', () => {
            if (navbarToggler && window.getComputedStyle(navbarToggler).display !== 'none') {
                navbarToggler.click();
            }
        });
    });

    if (document.getElementById('portfolio-items')) {
        fetch('/json/blog.json')
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Could not load blog.json: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                blogJson = data;
                renderBlogCards(data);
            })
            .catch(error => {
                console.error('Error loading blog data:', error);
                const loadingMessage = document.querySelector(".portfolio-loading");
                if (loadingMessage) {
                    loadingMessage.textContent = "Blogbeiträge konnten nicht geladen werden.";
                }
                const allPortfolioLoadingMessage = document.querySelector(".all-portfolio-loading");
                if (allPortfolioLoadingMessage) {
                    allPortfolioLoadingMessage.textContent = "Blogbeiträge konnten nicht geladen werden.";
                }
            });
    }

    const yearElement = document.getElementById("year");
    if (yearElement) {
        yearElement.textContent = String(new Date().getFullYear());
    }

    const modalFromHash = window.location.hash
        ? document.getElementById(window.location.hash.slice(1))
        : null;
    if (modalFromHash && modalFromHash.classList.contains('modal') && typeof bootstrap !== 'undefined') {
        bootstrap.Modal.getOrCreateInstance(modalFromHash).show();
    }

});
