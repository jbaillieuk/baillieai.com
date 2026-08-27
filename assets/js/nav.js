(function () {
  var navToggle = document.getElementById("navbar-toggler");
  var nav = document.getElementById("navbar-nav");

  if (!navToggle || !nav) {
    return;
  }

  navToggle.addEventListener("click", function () {
    var expanded = navToggle.getAttribute("aria-expanded") === "true";
    navToggle.setAttribute("aria-expanded", String(!expanded));
    navToggle.classList.toggle("collapsed", expanded);
    nav.classList.toggle("show", !expanded);
  });
})();
