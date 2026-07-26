document.addEventListener('DOMContentLoaded', () => {
  // Intersection Observer for scroll-telling
  const observerOptions = {
    root: null,
    rootMargin: '0px',
    threshold: 0.15
  };

  const observer = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target); // Only animate once
      }
    });
  }, observerOptions);

  const scrollBlocks = document.querySelectorAll('.scroll-block');
  scrollBlocks.forEach(block => observer.observe(block));

  // Authentication check for Write privileges
  checkAuth();

  // Record site visit
  if (typeof recordSiteView === 'function') {
    recordSiteView();
  }
});

function checkAuth() {
  const isLoggedIn = localStorage.getItem('mole_admin_logged_in') === 'true';
  const writeBtns = document.querySelectorAll('.btn-admin');
  
  if (writeBtns.length > 0) {
    writeBtns.forEach(btn => {
      if (isLoggedIn) {
        btn.classList.remove('btn-hidden');
      } else {
        btn.classList.add('btn-hidden');
      }
    });
  }

  // Handle dynamic Insights link in navigation
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    let insightsLink = document.getElementById('nav-insights');
    
    if (isLoggedIn) {
      if (!insightsLink) {
        insightsLink = document.createElement('a');
        insightsLink.href = 'insights.html';
        insightsLink.id = 'nav-insights';
        insightsLink.innerText = 'Insights';
        
        // Add active class if we are on the insights page
        if (window.location.pathname.includes('insights.html')) {
          insightsLink.classList.add('active');
        }
        
        navLinks.appendChild(insightsLink);
      }
    } else {
      if (insightsLink) {
        insightsLink.remove();
      }
    }
  }
}

function handleLogin(event) {
  event.preventDefault();
  const idInput = document.getElementById('adminId').value;
  const pwInput = document.getElementById('adminPw').value;
  const errorMsg = document.getElementById('errorMsg');

  if (idInput === 'mole' && pwInput === '2026') {
    localStorage.setItem('mole_admin_logged_in', 'true');
    window.location.href = 'index.html';
  } else {
    errorMsg.style.display = 'block';
  }
}

function handleLogout() {
  localStorage.removeItem('mole_admin_logged_in');
  window.location.reload();
}
