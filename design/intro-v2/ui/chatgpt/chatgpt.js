/* UI.chatgpt: ChatGPT desktop app (new app, Chat view), Windows 11 26H2 frame, light theme. Plain script, no modules.
   const w = UI.chatgpt.mount(el, {width:1000,height:620});  w.set(state);  w.rect(key);  w.metrics();
   state: typed 0..1, sent 0..1, variant 'without'|'with', tools 0..3 (fraction = row easing in; row i runs while tools-i<1),
          worked 0..1 (Worked for line), answer 0..1 (words streamed), t (s, blink + shimmer), caret 0|1|null (null = blink by t). */
(function(){
"use strict";
var UI = (window.UI = window.UI || {});
var ICONS = {"search":"<svg viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7.33057 1.98535C10.2484 1.98535 12.6136 4.3508 12.6138 7.26855C12.6138 8.58031 12.1346 9.77942 11.3433 10.7031L13.9897 13.3496C14.1655 13.5253 14.1655 13.8106 13.9897 13.9863C13.814 14.1621 13.5288 14.1621 13.353 13.9863L10.7017 11.335C9.78678 12.0942 8.61243 12.5518 7.33057 12.5518C4.41281 12.5516 2.04736 10.1864 2.04736 7.26855C2.04754 4.35091 4.41292 1.98553 7.33057 1.98535ZM7.33057 2.88574C4.90998 2.88592 2.94793 4.84796 2.94775 7.26855C2.94775 9.68929 4.90987 11.6522 7.33057 11.6523C9.75141 11.6523 11.7144 9.6894 11.7144 7.26855C11.7142 4.84786 9.75131 2.88574 7.33057 2.88574Z\" fill=\"currentColor\" /> </svg> ","sidebar":"<svg viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M6.83496 3.99992C6.38353 4.00411 6.01421 4.0122 5.69824 4.03801C5.31232 4.06954 5.03904 4.12266 4.82227 4.20012L4.62207 4.28606C4.18264 4.50996 3.81498 4.85035 3.55859 5.26848L3.45605 5.45207C3.33013 5.69922 3.25006 6.01354 3.20801 6.52824C3.16533 7.05065 3.16504 7.71885 3.16504 8.66301V11.3271C3.16504 12.2712 3.16533 12.9394 3.20801 13.4618C3.25006 13.9766 3.33013 14.2909 3.45605 14.538L3.55859 14.7216C3.81498 15.1397 4.18266 15.4801 4.62207 15.704L4.82227 15.79C5.03904 15.8674 5.31234 15.9205 5.69824 15.9521C6.01398 15.9779 6.383 15.986 6.83398 15.9902L6.83496 3.99992ZM18.165 11.3271C18.165 12.2493 18.1653 12.9811 18.1172 13.5702C18.0745 14.0924 17.9916 14.5472 17.8125 14.9648L17.7295 15.1415C17.394 15.8 16.8834 16.3511 16.2568 16.7353L15.9814 16.8896C15.5157 17.1268 15.0069 17.2285 14.4102 17.2773C13.821 17.3254 13.0893 17.3251 12.167 17.3251H7.83301C6.91071 17.3251 6.17898 17.3254 5.58984 17.2773C5.06757 17.2346 4.61294 17.1508 4.19531 16.9716L4.01855 16.8896C3.36014 16.5541 2.80898 16.0434 2.4248 15.4169L2.27051 15.1415C2.03328 14.6758 1.93158 14.167 1.88281 13.5702C1.83468 12.9811 1.83496 12.2493 1.83496 11.3271V8.66301C1.83496 7.74072 1.83468 7.00898 1.88281 6.41985C1.93157 5.82309 2.03329 5.31432 2.27051 4.84856L2.4248 4.57317C2.80898 3.94666 3.36012 3.436 4.01855 3.10051L4.19531 3.0175C4.61285 2.83843 5.06771 2.75548 5.58984 2.71281C6.17898 2.66468 6.91071 2.66496 7.83301 2.66496H12.167C13.0893 2.66496 13.821 2.66468 14.4102 2.71281C15.0069 2.76157 15.5157 2.86329 15.9814 3.10051L16.2568 3.25481C16.8833 3.63898 17.394 4.19012 17.7295 4.84856L17.8125 5.02531C17.9916 5.44285 18.0745 5.89771 18.1172 6.41985C18.1653 7.00898 18.165 7.74072 18.165 8.66301V11.3271ZM8.16406 15.995H12.167C13.1112 15.995 13.7794 15.9947 14.3018 15.9521C14.8164 15.91 15.1308 15.8299 15.3779 15.704L15.5615 15.6015C15.9797 15.3451 16.32 14.9774 16.5439 14.538L16.6299 14.3378C16.7074 14.121 16.7605 13.8478 16.792 13.4618C16.8347 12.9394 16.835 12.2712 16.835 11.3271V8.66301C16.835 7.71885 16.8347 7.05065 16.792 6.52824C16.7605 6.14232 16.7073 5.86904 16.6299 5.65227L16.5439 5.45207C16.32 5.01264 15.9796 4.64498 15.5615 4.3886L15.3779 4.28606C15.1308 4.16013 14.8165 4.08006 14.3018 4.03801C13.7794 3.99533 13.1112 3.99504 12.167 3.99504H8.16406C8.16407 3.99667 8.16504 3.99829 8.16504 3.99992L8.16406 15.995Z\" fill=\"currentColor\" /> </svg> ","mic":"<svg viewBox=\"0 0 20 20\" fill=\"currentColor\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M15.7806 10.1963C16.1326 10.3011 16.3336 10.6714 16.2288 11.0234L16.1487 11.2725C15.3429 13.6262 13.2236 15.3697 10.6644 15.6299L10.6653 16.835H12.0833L12.2171 16.8486C12.5202 16.9106 12.7484 17.1786 12.7484 17.5C12.7484 17.8214 12.5202 18.0894 12.2171 18.1514L12.0833 18.165H7.91632C7.5492 18.1649 7.25128 17.8672 7.25128 17.5C7.25128 17.1328 7.5492 16.8351 7.91632 16.835H9.33527L9.33429 15.6299C6.775 15.3697 4.6558 13.6262 3.84992 11.2725L3.76984 11.0234L3.74445 10.8906C3.71751 10.5825 3.91011 10.2879 4.21808 10.1963C4.52615 10.1047 4.84769 10.2466 4.99347 10.5195L5.04523 10.6436L5.10871 10.8418C5.8047 12.8745 7.73211 14.335 9.99933 14.335C12.3396 14.3349 14.3179 12.7789 14.9534 10.6436L15.0052 10.5195C15.151 10.2466 15.4725 10.1046 15.7806 10.1963ZM12.2513 5.41699C12.2513 4.17354 11.2437 3.16521 10.0003 3.16504C8.75675 3.16504 7.74835 4.17343 7.74835 5.41699V9.16699C7.74853 10.4104 8.75685 11.418 10.0003 11.418C11.2436 11.4178 12.2511 10.4103 12.2513 9.16699V5.41699ZM13.5814 9.16699C13.5812 11.1448 11.9781 12.7479 10.0003 12.748C8.02232 12.748 6.41845 11.1449 6.41828 9.16699V5.41699C6.41828 3.43889 8.02221 1.83496 10.0003 1.83496C11.9783 1.83514 13.5814 3.439 13.5814 5.41699V9.16699Z\" /> </svg> ","arrowUp":"<svg viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M9.33467 16.6663V4.93978L4.6374 9.63704L4.1667 9.16634L3.69599 8.69661L9.52998 2.86263L9.63447 2.77767C9.8925 2.60753 10.2433 2.63564 10.4704 2.86263L16.3034 8.69661L16.3884 8.80111C16.5588 9.05922 16.5306 9.40982 16.3034 9.63704C16.0762 9.86414 15.7255 9.89242 15.4675 9.722L15.363 9.63704L10.6647 4.9388V16.6663C10.6647 17.0336 10.367 17.3314 9.99971 17.3314C9.63259 17.3312 9.33467 17.0335 9.33467 16.6663ZM4.6374 9.63704C4.3777 9.89674 3.95569 9.89674 3.69599 9.63704C3.43657 9.37744 3.43668 8.95628 3.69599 8.69661L4.6374 9.63704Z\" fill=\"currentColor\" /> </svg> ","chevron":"<svg viewBox=\"0 0 20 21\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M15.2793 7.71101C15.539 7.45131 15.961 7.45131 16.2207 7.71101C16.4804 7.97071 16.4804 8.39272 16.2207 8.65242L10.4707 14.4024C10.211 14.6621 9.78902 14.6621 9.52932 14.4024L3.77932 8.65242L3.69436 8.54792C3.52385 8.28979 3.55205 7.93828 3.77932 7.71101C4.00659 7.48374 4.3581 7.45554 4.61623 7.62605L4.72073 7.71101L10 12.9903L15.2793 7.71101Z\" fill=\"currentColor\" stroke=\"currentColor\" stroke-width=\"0.6\" /> </svg> ","plus":"<svg viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M9.33496 16.5V10.665H3.5C3.13273 10.665 2.83496 10.3673 2.83496 10C2.83496 9.63273 3.13273 9.33496 3.5 9.33496H9.33496V3.5C9.33496 3.13273 9.63273 2.83496 10 2.83496C10.3673 2.83496 10.665 3.13273 10.665 3.5V9.33496H16.5L16.6338 9.34863C16.9369 9.41057 17.165 9.67857 17.165 10C17.165 10.3214 16.9369 10.5894 16.6338 10.6514L16.5 10.665H10.665V16.5C10.665 16.8673 10.3673 17.165 10 17.165C9.63273 17.165 9.33496 16.8673 9.33496 16.5Z\" fill=\"currentColor\" /> </svg> ","skill":"<svg viewBox=\"0 0 24 24\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M11.912 21.413c-.383.45-.883.683-1.5.7-.616.016-1.116-.192-1.5-.625-.375-.434-.454-1.034-.237-1.8L9.687 16H4.575c-.567 0-1.008-.162-1.325-.488a1.68 1.68 0 0 1-.475-1.2c0-.474.154-.9.462-1.274l8.9-10.563c.384-.45.884-.683 1.5-.7.617-.017 1.113.192 1.488.625.383.433.467 1.033.25 1.8L14.312 8h5.113c.567 0 1.008.167 1.325.5.325.333.488.737.488 1.212 0 .467-.159.884-.476 1.25l-8.85 10.45Z\" stroke=\"currentColor\" stroke-width=\"1.875\" stroke-linejoin=\"round\" /> </svg> ","copy":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M7.6 6.4v-.3a2.6 2.6 0 0 1 2.6-2.6h3.7a2.6 2.6 0 0 1 2.6 2.6v3.7a2.6 2.6 0 0 1-2.6 2.6h-.3\"/><rect x=\"3.4\" y=\"7.4\" width=\"9.2\" height=\"9.2\" rx=\"2.6\"/></svg>","thumbs":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><g transform=\"translate(0 -.5) scale(.72)\"><path d=\"M5.5 8.6h-2.2v7.2h2.2zM5.5 9.2 8.1 4.1a1.4 1.4 0 0 1 2.5 1.2V8h3.5a1.5 1.5 0 0 1 1.5 1.8l-.9 4.6a1.9 1.9 0 0 1-1.8 1.4H5.5\"/></g><g transform=\"translate(19.6 20.4) rotate(180) scale(.72)\"><path d=\"M5.5 8.6h-2.2v7.2h2.2zM5.5 9.2 8.1 4.1a1.4 1.4 0 0 1 2.5 1.2V8h3.5a1.5 1.5 0 0 1 1.5 1.8l-.9 4.6a1.9 1.9 0 0 1-1.8 1.4H5.5\"/></g></svg>","clock":"<svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4ZM2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12ZM12 6C12.5523 6 13 6.44772 13 7V12C13 12.2652 12.8946 12.5196 12.7071 12.7071L10.2071 15.2071C9.81658 15.5976 9.18342 15.5976 8.79289 15.2071C8.40237 14.8166 8.40237 14.1834 8.79289 13.7929L11 11.5858V7C11 6.44772 11.4477 6 12 6Z\"/></svg>","dots":"<svg viewBox=\"0 0 20 20\" fill=\"currentColor\"><circle cx=\"4.5\" cy=\"10\" r=\"1.3\"/><circle cx=\"10\" cy=\"10\" r=\"1.3\"/><circle cx=\"15.5\" cy=\"10\" r=\"1.3\"/></svg>","compose":"<svg viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"> <path d=\"M6.33325 1.88379C6.58178 1.88379 6.78345 2.08546 6.78345 2.33398C6.78328 2.58237 6.58168 2.78418 6.33325 2.78418H4.66626C3.62638 2.78435 2.78362 3.62711 2.78345 4.66699V11.334C2.78361 12.3739 3.62637 13.2176 4.66626 13.2178H11.3333C12.3733 13.2178 13.2169 12.374 13.217 11.334V9.66699C13.2172 9.41872 13.418 9.21795 13.6663 9.21777C13.9147 9.21777 14.1163 9.41861 14.1165 9.66699V11.334C14.1163 12.871 12.8703 14.1172 11.3333 14.1172H4.66626C3.12932 14.117 1.88322 12.8709 1.88306 11.334V4.66699C1.88323 3.13006 3.12933 1.88396 4.66626 1.88379H6.33325Z\" fill=\"currentColor\"/> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M10.8948 2.375C11.6494 1.63227 12.8628 1.63698 13.6116 2.38574C14.362 3.13643 14.3637 4.35266 13.6165 5.10644L9.36353 9.39355C9.01402 9.74579 8.56977 9.98985 8.08521 10.0967L6.17603 10.5166C5.74813 10.6107 5.36686 10.2296 5.46118 9.80176L5.88208 7.89746C5.98978 7.4105 6.23578 6.96428 6.59106 6.61426L10.8948 2.375ZM12.9749 3.02148C12.5756 2.62258 11.9289 2.62086 11.5266 3.0166L7.2229 7.25586C6.99148 7.4839 6.83116 7.77457 6.76099 8.0918L6.44165 9.53711L7.89185 9.21777C8.20744 9.14811 8.49721 8.98919 8.72485 8.75976L12.9778 4.47266C13.3759 4.07066 13.375 3.42164 12.9749 3.02148Z\" fill=\"currentColor\"/> </svg> ","chat":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M10 3.2a6.8 6.8 0 1 0 0 13.6c1.1 0 2.1-.2 3-.7l3 .9-.9-2.9A6.8 6.8 0 0 0 10 3.2Z\"/></svg>","books":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"3\" y=\"3.5\" width=\"3.2\" height=\"13\" rx=\".9\"/><rect x=\"7.6\" y=\"3.5\" width=\"3.2\" height=\"13\" rx=\".9\"/><path d=\"m12.6 5.2 2.9-.9 2.2 10.9-2.9.9z\"/></svg>","projects":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"3.6\" y=\"3\" width=\"12.8\" height=\"14\" rx=\"2.6\"/><path d=\"M7 7.6h6M7 10.4h6M7 13.2h3.4\"/></svg>","plugins":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"10\" cy=\"10\" r=\"3.1\"/><path d=\"M13.1 7.2v3.6a1.8 1.8 0 0 0 3.6 0V10a6.7 6.7 0 1 0-2.6 5.3\"/></svg>","up":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3 10.5V15a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 17 15v-4.5M10 3v9M6.8 6.1 10 3l3.2 3.1\"/></svg>","regen":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M15.6 8.2A5.8 5.8 0 0 0 5 6.4M4.4 11.8A5.8 5.8 0 0 0 15 13.6\"/><path d=\"M5.1 3.4v3.2h3.2M14.9 16.6v-3.2h-3.2\"/></svg>","check":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m4.6 10.4 3.6 3.6 7.2-8\"/></svg>","book":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M5 3.8h8.6a1.4 1.4 0 0 1 1.4 1.4v10.6H6.4A1.4 1.4 0 0 0 5 17.2z\"/><path d=\"M5 3.8v13.4M8.2 7.4h4.4\"/></svg>","tool":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M12.6 4.1a3.6 3.6 0 0 0-4.5 4.5L3.6 13.1a1.6 1.6 0 0 0 2.3 2.3l4.5-4.5a3.6 3.6 0 0 0 4.5-4.5L12.4 8.2 11 6.8z\"/></svg>","thumbu":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><g transform=\"translate(0 0)\"><path d=\"M5.5 8.6h-2.2v7.2h2.2zM5.5 9.2 8.1 4.1a1.4 1.4 0 0 1 2.5 1.2V8h3.5a1.5 1.5 0 0 1 1.5 1.8l-.9 4.6a1.9 1.9 0 0 1-1.8 1.4H5.5\"/></g></svg>","thumbd":"<svg viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" xmlns=\"http://www.w3.org/2000/svg\"><g transform=\"translate(20 20) rotate(180)\"><path d=\"M5.5 8.6h-2.2v7.2h2.2zM5.5 9.2 8.1 4.1a1.4 1.4 0 0 1 2.5 1.2V8h3.5a1.5 1.5 0 0 1 1.5 1.8l-.9 4.6a1.9 1.9 0 0 1-1.8 1.4H5.5\"/></g></svg>"};
var LOGO = "<svg viewBox=\"0 0 21 21\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path transform=\"translate(0.098245 0.40908)\" fill=\"currentColor\" d=\"M11.6475 18.3409C11.0975 18.3409 10.575 18.2364 10.08 18.0274C9.58502 17.8184 9.14502 17.5269 8.76002 17.1529C8.34202 17.2959 7.90751 17.3674 7.45651 17.3674C6.71951 17.3674 6.03751 17.1859 5.41051 16.8229C4.78351 16.4599 4.27751 15.9649 3.89251 15.3379C3.51851 14.7109 3.33151 14.0124 3.33151 13.2424C3.33151 12.9234 3.37551 12.5769 3.46351 12.2029C3.02351 11.7959 2.68251 11.3284 2.44051 10.8004C2.19851 10.2614 2.07751 9.70044 2.07751 9.11744C2.07751 8.52344 2.20401 7.95144 2.45701 7.40144C2.71001 6.85144 3.06201 6.37844 3.51301 5.98244C3.97501 5.57544 4.50851 5.29494 5.11351 5.14094C5.23451 4.51394 5.48751 3.95294 5.87251 3.45794C6.26851 2.95194 6.75252 2.55594 7.32452 2.26994C7.89652 1.98394 8.50702 1.84094 9.15602 1.84094C9.70602 1.84094 10.2285 1.94544 10.7235 2.15444C11.2185 2.36344 11.6585 2.65494 12.0435 3.02894C12.4615 2.88594 12.896 2.81444 13.347 2.81444C14.084 2.81444 14.766 2.99594 15.393 3.35894C16.02 3.72194 16.5205 4.21694 16.8945 4.84394C17.2795 5.47094 17.472 6.16944 17.472 6.93944C17.472 7.25844 17.428 7.60494 17.34 7.97894C17.78 8.38594 18.121 8.85894 18.363 9.39794C18.605 9.92594 18.726 10.4814 18.726 11.0644C18.726 11.6584 18.5995 12.2304 18.3465 12.7804C18.0935 13.3304 17.736 13.8089 17.274 14.2159C16.823 14.6119 16.295 14.8869 15.69 15.0409C15.569 15.6679 15.3105 16.2289 14.9145 16.7239C14.5295 17.2299 14.051 17.6259 13.479 17.9119C12.907 18.1979 12.2965 18.3409 11.6475 18.3409ZM7.57201 16.2784C8.12201 16.2784 8.60051 16.1629 9.00751 15.9319L12.1095 14.1499C12.2195 14.0729 12.2745 13.9684 12.2745 13.8364V12.4174L8.28152 14.7109C8.03952 14.8539 7.79751 14.8539 7.55552 14.7109L4.43701 12.9124C4.43701 12.9454 4.43151 12.9839 4.42051 13.0279C4.42051 13.0719 4.42051 13.1379 4.42051 13.2259C4.42051 13.7869 4.55252 14.3039 4.81651 14.7769C5.09152 15.2389 5.47101 15.6019 5.95501 15.8659C6.43901 16.1409 6.97801 16.2784 7.57201 16.2784ZM7.73701 13.5889C7.80301 13.6219 7.86351 13.6384 7.91851 13.6384C7.97351 13.6384 8.02852 13.6219 8.08352 13.5889L9.32101 12.8794L5.34451 10.5694C5.10251 10.4264 4.98151 10.2119 4.98151 9.92594V6.34544C4.43151 6.58744 3.99151 6.96144 3.66151 7.46744C3.33151 7.96244 3.16651 8.51244 3.16651 9.11744C3.16651 9.65644 3.30401 10.1734 3.57901 10.6684C3.85401 11.1634 4.21151 11.5374 4.65151 11.7904L7.73701 13.5889ZM11.6475 17.2519C12.2305 17.2519 12.7585 17.1199 13.2315 16.8559C13.7045 16.5919 14.0785 16.2289 14.3535 15.7669C14.6285 15.3049 14.766 14.7879 14.766 14.2159V10.6519C14.766 10.5199 14.711 10.4209 14.601 10.3549L13.347 9.62894V14.2324C13.347 14.5184 13.226 14.7329 12.984 14.8759L9.86551 16.6744C10.4045 17.0594 10.9985 17.2519 11.6475 17.2519ZM12.2745 11.2129V8.96894L10.41 7.91294L8.52902 8.96894V11.2129L10.41 12.2689L12.2745 11.2129ZM7.45651 5.94944C7.45651 5.66344 7.57752 5.44894 7.81952 5.30594L10.938 3.50744C10.399 3.12244 9.80502 2.92994 9.15602 2.92994C8.57302 2.92994 8.04501 3.06194 7.57201 3.32594C7.09902 3.58994 6.72502 3.95294 6.45002 4.41494C6.18602 4.87694 6.05401 5.39394 6.05401 5.96594V9.51344C6.05401 9.64544 6.10901 9.74994 6.21902 9.82694L7.45651 10.5529V5.94944ZM15.8385 13.8364C16.3885 13.5944 16.823 13.2204 17.142 12.7144C17.472 12.2084 17.637 11.6584 17.637 11.0644C17.637 10.5254 17.4995 10.0084 17.2245 9.51344C16.9495 9.01844 16.592 8.64444 16.152 8.39144L13.0665 6.60944C13.0005 6.56544 12.94 6.54894 12.885 6.55994C12.83 6.55994 12.775 6.57644 12.72 6.60944L11.4825 7.30244L15.4755 9.62894C15.5965 9.69494 15.6845 9.78294 15.7395 9.89294C15.8055 9.99194 15.8385 10.1129 15.8385 10.2559V13.8364ZM12.522 5.45444C12.764 5.30044 13.006 5.30044 13.248 5.45444L16.383 7.28594C16.383 7.20894 16.383 7.10994 16.383 6.98894C16.383 6.46094 16.251 5.96044 15.987 5.48744C15.734 5.00344 15.3655 4.61844 14.8815 4.33244C14.4085 4.04644 13.8585 3.90344 13.2315 3.90344C12.6815 3.90344 12.203 4.01894 11.796 4.24994L8.69402 6.03194C8.58402 6.10894 8.52902 6.21344 8.52902 6.34544V7.76444L12.522 5.45444Z\"/></svg>";
var PROMPT = "Vi\u1ebft th\u00f4ng b\u00e1o cho b\u1ec7nh nh\u00e2n: t\u1eeb 01/08 \u0111\u1ed5i \u0111\u01b0\u1ee3c gi\u1edd kh\u00e1m ngay tr\u00ean app, ch\u1eadm nh\u1ea5t 2 ti\u1ebfng tr\u01b0\u1edbc gi\u1edd kh\u00e1m.";
var LONG_MD = "**THÔNG BÁO: Từ 01/08, quý khách có thể đổi giờ khám ngay trên ứng dụng**\n\nKính gửi Quý bệnh nhân,\n\nĐể việc đặt và quản lý lịch khám thuận tiện hơn, **từ ngày 01/08**, Quý bệnh nhân có thể **tự đổi giờ khám trực tiếp trên ứng dụng** mà không cần gọi điện hay đến quầy tiếp đón.\n\n**Cách đổi giờ khám:**\n1. Mở ứng dụng và đăng nhập tài khoản.\n2. Vào mục **\"Lịch hẹn của tôi\"**.\n3. Chọn lịch khám muốn thay đổi, bấm **\"Đổi giờ khám\"**.\n4. Chọn khung giờ mới còn trống và bấm **\"Xác nhận\"**.\n\n**Lưu ý quan trọng:**\n- Quý bệnh nhân cần đổi giờ **chậm nhất 2 tiếng trước giờ khám đã đặt**. Ví dụ: lịch khám lúc 10:00 thì phải đổi trước 08:00 cùng ngày.\n- Khi còn dưới 2 tiếng trước giờ khám, ứng dụng sẽ không cho đổi lịch nữa. Trường hợp này, xin vui lòng liên hệ tổng đài/quầy tiếp đón để được hỗ trợ.\n- Sau khi đổi thành công, Quý bệnh nhân sẽ nhận được thông báo xác nhận lịch mới trên ứng dụng.\n\nNếu cần hỗ trợ, xin vui lòng liên hệ hotline **[số điện thoại]** hoặc quầy tiếp đón.\n\nTrân trọng cảm ơn Quý bệnh nhân đã tin tưởng và đồng hành cùng chúng tôi.\n\n**[Tên bệnh viện/phòng khám]**";
var SHORT = ["Từ ngày 01/08, anh chị có thể tự đổi giờ khám ngay trên ứng dụng.","Vui lòng đổi chậm nhất 2 tiếng trước giờ khám đã hẹn."];
var TOOLS = [
  {run:["Reading","vietnamese skill"], done:["Read","vietnamese skill"], ic:"book"},
  {run:["Calling","vi_brief"], done:["Called","vi_brief"], srv:"vietnamese-drill", ic:"tool"},
  {run:["Calling","vi_check"], done:["Called","vi_check"], srv:"vietnamese-drill", ic:"tool"}
];
var CHAT_TITLE = "Th\u00f4ng b\u00e1o \u0111\u1ed5i gi\u1edd kh\u00e1m";
var RECENTS = ["Plan my next vacation","Help me organize my week","Find a recipe with what I have"];

function clamp(x,a,b){ return x<a?a:(x>b?b:x); }
function ease(x){ x=clamp(x,0,1); return x*x*(3-2*x); }
function easeOut(x){ x=clamp(x,0,1); return 1-Math.pow(1-x,3); }
function lerp(a,b,t){ return a+(b-a)*t; }
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }
function ic(name, cls){ return '<span class="chatgpt-ic'+(cls?" "+cls:"")+'">'+ICONS[name]+'</span>'; }

/* ---- tiny markdown: **bold**, "1. " ordered, "- " bullets, blank line = paragraph break */
function inline(s){ return esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>"); }
function mdBlocks(md){
  var out=[], lines=md.split("\n"), para=null, list=null;
  function flush(){ if(para){ out.push("<p>"+inline(para.join(" "))+"</p>"); para=null; } if(list){ out.push(list.html()); list=null; } }
  lines.forEach(function(L){
    var o=/^(\d+)\.\s+(.*)$/.exec(L), u=/^-\s+(.*)$/.exec(L);
    if(!L.trim()){ flush(); return; }
    if(o||u){
      var kind=o?"ol":"ul";
      if(para){ out.push("<p>"+inline(para.join(" "))+"</p>"); para=null; }
      if(list && list.kind!==kind){ out.push(list.html()); list=null; }
      if(!list){ list={kind:kind, items:[], html:function(){ var k=this.kind; return "<"+k+">"+this.items.map(function(t,i){ return '<li><span class="chatgpt-mk">'+(k==="ol"?(i+1)+".":"\u2022")+'</span><span class="chatgpt-li">'+inline(t)+"</span></li>"; }).join("")+"</"+k+">"; }}; }
      list.items.push(o?o[2]:u[1]);
    } else { if(list){ out.push(list.html()); list=null; } (para=para||[]).push(L); }
  });
  flush(); return out.join("");
}
/* wrap every word (and list marker) in <span class="w"> so the stream can fade them in one by one */
function wordify(root){
  var ws=[];
  (function walk(n){
    for(var c=n.firstChild;c;){
      var nx=c.nextSibling;
      if(c.nodeType===3){
        var parts=c.nodeValue.split(/(\s+)/), frag=document.createDocumentFragment();
        parts.forEach(function(p){ if(!p) return; if(/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p)); else { var s=el("span","w"); s.textContent=p; ws.push(s); frag.appendChild(s); } });
        n.replaceChild(frag,c);
      } else if(c.nodeType===1){
        if(c.classList.contains("chatgpt-mk")){ c.classList.add("w"); ws.push(c); } else walk(c);
      }
      c=nx;
    }
  })(root);
  return ws;
}

/* ---- the conversation column: bubble, tool rows, answer. Shared by the window and by standalone page copies. */
function buildCol(host, variant, W){
  var col=el("div","chatgpt-col"); col.style.width=W+"px"; host.appendChild(col);
  var bub=el("div","chatgpt-bubble-row"); bub.innerHTML='<div class="chatgpt-bubble">'+esc(PROMPT)+'</div>'; col.appendChild(bub);
  var toolsBox=null, toolEls=[], worked=null;
  if(variant==="with"){
    toolsBox=el("div","chatgpt-tools"); col.appendChild(toolsBox);
    TOOLS.forEach(function(){ var r=el("div","chatgpt-tool"); toolsBox.appendChild(r); toolEls.push(r); });
    worked=el("div","chatgpt-worked"); toolsBox.appendChild(worked);
  }
  var ans=el("div","chatgpt-answer");
  ans.innerHTML = variant==="with" ? SHORT.map(function(s){ return "<p>"+inline(s)+"</p>"; }).join("") : mdBlocks(LONG_MD);
  col.appendChild(ans);
  var ws=wordify(ans);
  var acts=el("div","chatgpt-actions", ic("copy")+ic("thumbu")+ic("thumbd")+ic("up")+ic("regen")); col.appendChild(acts);
  var C={root:col, bub:bub, tools:toolsBox, toolEls:toolEls, worked:worked, ans:ans, acts:acts, ws:ws, N:ws.length, variant:variant, shown:-1, lines:null, W:W};
  return C;
}
function layoutLines(C){
  /* line table of the answer words: [{first, bottom}] in column px (offset based, transform free) */
  var L=[], last=-1e9, prev=null;
  for(var i=0;i<C.ws.length;i++){
    var s=C.ws[i], top=0, n=s, h=s.offsetHeight;
    while(n && n!==C.root){ top+=n.offsetTop; n=n.offsetParent; }
    var key=Math.round(top/4);
    if(prev===null || key!==prev){ L.push({first:i, bottom:top+h}); prev=key; }
    else L[L.length-1].bottom=Math.max(L[L.length-1].bottom, top+h);
  }
  C.lines=L; return L;
}
function revealBottom(C, n){
  /* continuous bottom of the streamed text, in column px */
  var L=C.lines; if(!L||!L.length) return 0;
  n=clamp(n,0,C.N);
  var j=0; while(j+1<L.length && L[j+1].first<=n) j++;
  var nextFirst = j+1<L.length ? L[j+1].first : C.N;
  var prevB = j>0 ? L[j-1].bottom : (L[j].bottom-28);
  var f = nextFirst>L[j].first ? clamp((n-L[j].first)/(nextFirst-L[j].first),0,1) : 1;
  return prevB + (L[j].bottom-prevB)*f;
}
function applyCol(C, S, o){
  var sent=ease(S.sent), tools=Math.max(0,+S.tools||0), ansP=clamp(+S.answer||0,0,1);
  C.bub.style.opacity=sent; C.bub.style.display=sent>0.001?"flex":"none";
  C.bub.style.transform="translateY("+((1-sent)*14).toFixed(2)+"px)";
  if(C.variant==="with"){
    TOOLS.forEach(function(tl,i){
      var a=clamp(tools-i,0,1), e=ease(a), running=(tools-i)<1.0, n=running?tl.run:tl.done, node=C.toolEls[i];
      node.style.height=Math.round(36*e)+"px"; node.style.opacity=e; node.style.transform="translateY("+((1-e)*6).toFixed(2)+"px)";
      var lead = running ? '<span class="chatgpt-spin" style="transform:rotate('+((+S.t||0)*360*1.1).toFixed(1)+'deg)"></span>' : ic("check","ok");
      var sh = running ? "sh" : "";
      var bp = running ? (100-(((+S.t||0)*0.9)%1)*100) : 100;
      node.innerHTML = lead+'<span class="chatgpt-tv '+sh+'" style="background-position:'+bp+'% 0">'+n[0]+'</span><span class="chatgpt-td">'+esc(n[1])+'</span>'+(tl.srv&&!running?'<span class="chatgpt-srv">'+tl.srv+'</span>':'');
    });
    var wk=ease(S.worked);
    C.worked.style.height=Math.round(40*wk)+"px"; C.worked.style.opacity=wk;
    C.worked.innerHTML='<span>Worked for 24s</span>'+ic("chevron","ch")+'<i></i>';
  }
  var n=ansP*(C.N+2.4);
  C.ans.style.visibility = ansP>0 ? "visible" : "hidden";
  var sig = (C.variant==="with" ? C.toolEls.map(function(e){ return e.style.height; }).join()+C.worked.style.height : "")+"|"+C.bub.style.display;
  if(sig!==C.sig){ C.sig=sig; C.lines=null; }
  if(n!==C.shown){
    var lo=Math.max(0,Math.floor(Math.min(n,C.shown<0?0:C.shown))-4), hi=Math.min(C.N,Math.ceil(Math.max(n,C.shown<0?C.N:C.shown))+4);
    if(C.shown<0){ lo=0; hi=C.N; }
    for(var k=lo;k<hi;k++){ var op=clamp((n-k)/2.4,0,1); C.ws[k].style.opacity = op>=1?"":op.toFixed(3); if(op>=1) C.ws[k].style.opacity="1"; }
    C.shown=n;
  }
  var ar=ease(clamp((ansP-0.97)/0.03,0,1)); C.acts.style.opacity=ar; C.acts.style.display=ar>0?"flex":"none";
  if(!C.lines) layoutLines(C);
  return {bottom: revealBottom(C, n)};
}

function mount(host, opts){
  opts=opts||{};
  var W=opts.width||1000, H=opts.height||620, BAR=40;
  var root=el("div","chatgpt-root frame-win"); root.style.width=W+"px"; root.style.height=H+"px"; root.style.setProperty("--frame-bar",BAR+"px");
  host.appendChild(root);
  var SB=236, MW=W-SB, MH=H-BAR, COLW=600, COLX=Math.round((MW-COLW)/2), TOPBAR=52, COMPBOT=MH-44;
  root.innerHTML =
    '<div class="chatgpt-bar"><span class="chatgpt-appic"><img src="'+(opts.tileSrc||"")+'" alt=""></span>'+
      '<span class="chatgpt-menu"><span>File</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span></span>'+(UI.frame?UI.frame.caption():"")+'</div>'+
    '<div class="chatgpt-sidebar">'+
      '<div class="chatgpt-sb-head"><span class="nm">ChatGPT</span>'+ic("chevron","chv")+'<span class="sp"></span>'+ic("search","hb")+ic("sidebar","hb")+'</div>'+
      '<div class="chatgpt-sb-row">'+ic("compose")+'<span>New chat</span></div>'+
      '<div class="chatgpt-sb-row">'+ic("books")+'<span>Library</span></div>'+
      '<div class="chatgpt-sb-row">'+ic("projects")+'<span>Projects</span></div>'+
      '<div class="chatgpt-sb-label">Recents</div>'+
      '<div class="chatgpt-sb-recent" data-newchat><span>'+esc(CHAT_TITLE)+'</span></div>'+
      RECENTS.map(function(t){ return '<div class="chatgpt-sb-recent"><span>'+esc(t)+'</span></div>'; }).join("")+
    '</div>'+
    '<div class="chatgpt-main" data-main>'+
      '<div class="chatgpt-top"><span class="chatgpt-seg"><span class="on">Chat</span><span>Work</span></span></div>'+
      '<div class="chatgpt-hero" data-hero>What\u2019s on your mind today?</div>'+
      '<div class="chatgpt-thread" data-thread></div>'+
      '<div class="chatgpt-fade" data-fade></div>'+
      '<div class="chatgpt-composer" data-composer><div class="chatgpt-ctext" data-ctext></div>'+
        '<div class="chatgpt-crow"><span class="chatgpt-plus">'+ic("plus")+'</span><span class="chatgpt-mic">'+ic("mic")+'</span><span class="chatgpt-send" data-send>'+ic("arrowUp")+'</span></div></div>'+
      '<div class="chatgpt-note" data-note>ChatGPT can make mistakes. Check important info.</div>'+
    '</div>';
  var $=function(s){ return root.querySelector(s); };
  var E={main:$("[data-main]"), hero:$("[data-hero]"), thread:$("[data-thread]"), fade:$("[data-fade]"), comp:$("[data-composer]"),
         ctext:$("[data-ctext]"), send:$("[data-send]"), note:$("[data-note]"), newchat:$("[data-newchat]")};
  E.main.style.left=SB+"px"; E.main.style.width=MW+"px"; E.main.style.height=MH+"px";
  var logoImg=root.querySelector(".chatgpt-appic img"); if(opts.tileSrc===undefined) logoImg.parentNode.innerHTML=LOGO;
  var cols={}, colHost=E.thread;
  cols.without=buildCol(colHost,"without",COLW); cols.with=buildCol(colHost,"with",COLW);
  [cols.without,cols.with].forEach(function(C){ C.root.style.left=COLX+"px"; });
  var S={typed:0, sent:0, variant:"without", tools:0, worked:0, answer:0, t:0, caret:null};
  var R={}, M={scroll:0};

  function set(st){ if(st) for(var k in st) if(Object.prototype.hasOwnProperty.call(st,k)) S[k]=st[k]; render(); return api; }

  function offs(node, stop){ var x=0,y=0,n=node; while(n && n!==stop){ x+=n.offsetLeft; y+=n.offsetTop; n=n.offsetParent; } return {x:x,y:y}; }
  function rr(node, inCol){ var o=offs(node, root); if(inCol) o.y-=M.scroll; return {x:o.x, y:o.y, w:node.offsetWidth, h:node.offsetHeight}; }

  function render(){
    var typed=clamp(+S.typed||0,0,1), sent=ease(+S.sent||0), nch=Math.round(typed*PROMPT.length);
    var showSent = sent>0.001;
    var other = S.variant==="with" ? cols.without : cols.with, C = cols[S.variant==="with"?"with":"without"];
    other.root.style.display="none"; if(C.root.style.display==="none"){ C.lines=null; C.shown=-1; } C.root.style.display="block";

    /* composer content + height */
    var stacked = nch>38 && !showSent;
    var html;
    if(nch>0 && !showSent){
      var blink = S.caret==null ? (Math.floor((+S.t||0)*2)%2===0) : !!S.caret;
      html = esc(PROMPT.slice(0,nch))+'<span class="chatgpt-caret" data-caret style="opacity:'+(blink?1:0)+'"></span>';
    } else {
      var blink2 = S.caret==null ? (Math.floor((+S.t||0)*2)%2===0) : !!S.caret;
      html = '<span class="chatgpt-caret lead" data-caret style="opacity:'+(blink2&&!showSent?1:0)+'"></span><span class="ph">Ask anything</span>';
    }
    E.ctext.innerHTML=html;
    E.comp.classList.toggle("stack", stacked);
    E.comp.style.width=COLW+"px"; E.comp.style.left=COLX+"px";
    var homeTop=Math.round(MH*0.5-24);
    var h=E.comp.offsetHeight;
    var botTop=COMPBOT-h, top=lerp(homeTop, botTop, ease(clamp((+S.sent||0),0,1)));
    E.comp.style.top=Math.round(top)+"px";
    E.send.classList.toggle("on", nch>0 && !showSent);

    /* hero + note */
    var homeA=clamp(1-sent*3,0,1);
    E.hero.style.opacity=homeA; E.hero.style.display=homeA>0.002?"block":"none";
    E.hero.style.top=Math.round(homeTop-86)+"px";
    E.note.style.top=(COMPBOT+14)+"px";
    E.newchat.style.display=sent>0.001?"flex":"none"; E.newchat.style.opacity=sent;

    /* thread viewport */
    var thTop=TOPBAR, thBot=Math.round(top)-10;
    var V=Math.max(80, thBot-thTop);
    E.thread.style.top=thTop+"px"; E.thread.style.height=V+"px"; E.thread.style.left="0"; E.thread.style.width=MW+"px";
    E.thread.style.display=showSent?"block":"none";
    E.fade.style.top=(thBot-18)+"px"; E.fade.style.display=showSent?"block":"none";
    var info=applyCol(C,S);
    var tail = C.variant==="with" ? 56 : 70;
    var ansP=clamp(+S.answer||0,0,1);
    var scroll=0;
    if(showSent){
      var y = ansP>0 ? info.bottom : offs(C.ans,C.root).y;
      scroll=Math.max(0, y+tail+16-V);
      if(ansP>=0.999) scroll=Math.max(0,Math.min(scroll, C.root.offsetHeight+16-V));
    }
    M.scroll=scroll; M.V=V; M.thTop=thTop; M.C=C;
    C.root.style.top=(12-scroll).toFixed(2)+"px";
    collect(C, thTop, top, h);
  }

  function collect(C, thTop, top, h){
    var mainO={x:SB,y:BAR};
    var out={};
    out.composer={x:SB+COLX, y:BAR+top, w:COLW, h:h};
    var car=root.querySelector("[data-caret]"); if(car){ var co=offs(car,root); out.caret={x:co.x, y:co.y, w:2, h:car.offsetHeight||22}; }
    out.send=rr(E.send); out.send.x=out.send.x; 
    out.window={x:0,y:0,w:W,h:H};
    out.thread={x:SB, y:BAR+thTop, w:MW, h:M.V};
    if(E.thread.style.display!=="none"){
      var bb=C.bub.firstChild; var o=offs(bb,root); out.bubble={x:o.x, y:o.y, w:bb.offsetWidth, h:bb.offsetHeight};
      if(C.variant==="with") C.toolEls.forEach(function(n,i){ var o2=offs(n,root); out["tool:"+i]={x:o2.x, y:o2.y, w:n.offsetWidth, h:parseFloat(n.style.height)||0}; });
      if((+S.answer||0)>0){ var a=offs(C.ans,root); out.answer={x:a.x, y:a.y, w:C.ans.offsetWidth, h:C.ans.offsetHeight}; }
      var cr=offs(C.root,root); out.column={x:cr.x, y:cr.y, w:COLW, h:C.root.offsetHeight};
    }
    /* offs() of nodes inside the thread already include the thread/col top; fix to root space */
    R=out;
  }

  function rect(key){ var r=R[key]; return r?{x:r.x,y:r.y,w:r.w,h:r.h}:null; }
  function metrics(){ return {scroll:M.scroll, viewport:M.V, threadTop:BAR+M.thTop, colLeft:SB+COLX, colTop:BAR+M.thTop+12-M.scroll, colW:COLW, colH:M.C?M.C.root.offsetHeight:0}; }
  function find(text){
    var C=M.C; if(!C) return null; var tk=text.split(" ");
    for(var i=0;i+tk.length<=C.N;i++){
      var ok=true; for(var j=0;j<tk.length;j++){ var t=C.ws[i+j].textContent; if(j<tk.length-1 ? t!==tk[j] : t.indexOf(tk[j])!==0){ ok=false; break; } }
      if(!ok) continue;
      var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      for(var k=0;k<tk.length;k++){ var n=C.ws[i+k], o=offs(n,root); x0=Math.min(x0,o.x); y0=Math.min(y0,o.y); x1=Math.max(x1,o.x+n.offsetWidth); y1=Math.max(y1,o.y+n.offsetHeight); }
      return {x:x0,y:y0,w:x1-x0,h:y1-y0};
    }
    return null;
  }
  var api={ find:find, width:W, height:H, root:root, set:set, rect:rect, metrics:metrics, prompt:PROMPT,
    seek:function(t){ return set({t:t}); },
    state:function(){ var o={}; for(var k in S) o[k]=S[k]; return o; },
    keys:function(){ return Object.keys(R); } };
  set({});
  return api;
}

/* A standalone copy of the conversation column (same markup, same type) for paper pages in a scene.
   const p = UI.chatgpt.page(el, {variant:'without'}); p.set({answer:1, sent:1}) -> {bottom} ; p.root, p.height() */
function page(host, opts){
  opts=opts||{};
  var wrap=el("div","chatgpt-root chatgpt-pagehost"); host.appendChild(wrap);
  var C=buildCol(wrap, opts.variant||"without", opts.width||600);
  C.root.style.position="relative";
  return { root:wrap, col:C.root, words:C.N,
    set:function(st){ var S={sent:1,answer:1,tools:3,worked:1,t:0}; for(var k in st) S[k]=st[k]; var r=applyCol(C,S); return r; },
    height:function(){ return C.root.offsetHeight; },
    bottom:function(p){ if(!C.lines) layoutLines(C); return revealBottom(C,p*C.N); },
    relayout:function(){ layoutLines(C); } };
}

UI.chatgpt={mount:mount, page:page, prompt:PROMPT, short:SHORT, longText:LONG_MD, logo:LOGO};
})();
