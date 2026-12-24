/* UI.frame: chrome shared by the app windows. lights() = macOS 27 window buttons, caption() = Windows 11 26H2 caption buttons (46 px each, flush right). */
(function () {
  var UI = (window.UI = window.UI || {});
  UI.frame = {
    lights: function () { return '<span class="frame-lights"><i></i><i></i><i></i></span>'; },
    caption: function () {
      return '<span class="frame-caption"><i><svg viewBox="0 0 10 10"><path d="M0 5.5h10"/></svg></i><i><svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1.2"/></svg></i><i><svg viewBox="0 0 10 10"><path d="M.4.4l9.2 9.2M9.6.4L.4 9.6"/></svg></i></span>';
    }
  };
})();
