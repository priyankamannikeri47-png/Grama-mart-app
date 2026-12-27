const categories = [
  ["🥬","Vegetables"],["🍎","Fruits"],["🌾","Rice & Grains"],["🥛","Dairy"],["🧂","Spices"],["🍪","Snacks"]
];
const shops = [
  {name:"Sri Lakshmi General Store",area:"Tilakwadi",rating:"4.8",icon:"🏪",distance:"0.8 km"},
  {name:"Ganesh Provision Store",area:"Shahapur",rating:"4.6",icon:"🏬",distance:"1.2 km"},
  {name:"Green Basket Mart",area:"Vadgaon",rating:"4.7",icon:"🥦",distance:"1.7 km"}
];
let products = [
  {id:1,name:"Fresh Tomatoes",category:"Vegetables",price:32,unit:"kg",stock:true,icon:"🍅",shop:shops[0].name},
  {id:2,name:"Farm Potatoes",category:"Vegetables",price:28,unit:"kg",stock:true,icon:"🥔",shop:shops[1].name},
  {id:3,name:"Daily Milk",category:"Dairy",price:29,unit:"500 ml",stock:true,icon:"🥛",shop:shops[2].name},
  {id:4,name:"Basmati Rice",category:"Rice & Grains",price:95,unit:"kg",stock:true,icon:"🍚",shop:shops[0].name},
  {id:5,name:"Fresh Apples",category:"Fruits",price:140,unit:"kg",stock:false,icon:"🍎",shop:shops[1].name},
  {id:6,name:"Turmeric Powder",category:"Spices",price:42,unit:"100 g",stock:true,icon:"🟡",shop:shops[2].name},
  {id:7,name:"Bananas",category:"Fruits",price:50,unit:"dozen",stock:true,icon:"🍌",shop:shops[0].name},
  {id:8,name:"Tea Biscuits",category:"Snacks",price:25,unit:"pack",stock:false,icon:"🍪",shop:shops[1].name}
];
let cart = [];
let currentRole = "customer";
const $ = id => document.getElementById(id);
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function renderCategories(){ $("categoryGrid").innerHTML=categories.map(([icon,name])=>`<button class="category-card" data-category="${name}"><span class="category-emoji">${icon}</span><b>${name}</b></button>`).join(""); }
function renderShops(){ $("shopGrid").innerHTML=shops.map(s=>`<article class="shop-card"><div class="shop-avatar">${s.icon}</div><div><h3>${s.name}</h3><p>📍 ${s.area} · ${s.distance}</p><span class="shop-meta">★ ${s.rating} · Local store</span></div></article>`).join(""); }
function renderProducts(query=""){
 const filter=$("stockFilter").value;
 const q=query.toLowerCase();
 const list=products.filter(p=>(!q||`${p.name} ${p.category} ${p.shop}`.toLowerCase().includes(q))&&(filter==="all"||(filter==="in"?p.stock:!p.stock)));
 $("productGrid").innerHTML=list.length?list.map(p=>`<article class="product-card"><div class="product-image">${p.icon}</div><h3>${p.name}</h3><p>${p.shop}</p><div class="price">₹${p.price} <small style="font-size:10px;color:#819087">/ ${p.unit}</small></div><span class="stock ${p.stock?"in":"out"}">${p.stock?"● In stock":"● Out of stock"}</span><div class="product-actions"><button class="primary" data-add="${p.id}" ${!p.stock?"disabled":""}>Add to Cart</button><button class="outline" data-details="${p.id}">Details</button></div></article>`).join(""):`<p class="muted">No matching products found. Try another search.</p>`;
}
function updateCart(){ $("cartCount").textContent=cart.reduce((a,b)=>a+b.qty,0); }
function showRole(role){
 currentRole=role;
 if(role==="admin"){renderAdmin();return}
 if(role==="shopkeeper"){renderShopkeeper();return}
 $("heroTitle").innerHTML="Fresh groceries.<br><em>Closer to home.</em>";
 $("heroText").textContent="Discover products and compare availability from grocery stores around your selected location.";
 renderCategories();renderShops();renderProducts($("searchInput").value);
}
function renderAdmin(){
 $("heroTitle").innerHTML="Admin control.<br><em>One marketplace.</em>";
 $("heroText").textContent="Manage the Grama Mart marketplace, approve shopkeepers, monitor listings and review platform activity.";
 $("categoryGrid").innerHTML=`<article class="mini-card"><h3>Marketplace overview</h3><p>${shops.length} sample shops · ${products.length} products</p></article><article class="mini-card"><h3>Customer orders</h3><p>Demo view: connect an order database to show live orders.</p></article><article class="mini-card"><h3>Platform settings</h3><p>Manage categories, locations, offers and user access.</p></article>`;
 $("shopGrid").innerHTML=`<article class="mini-card"><h3>Shop approvals</h3><p>Review shopkeeper registration requests before their stores become public.</p><button class="primary" data-admin-action="approvals">Review applications</button></article><article class="mini-card"><h3>Manage stores</h3><p>View, approve, pause or remove marketplace stores.</p><button class="outline" data-admin-action="stores">Manage stores</button></article><article class="mini-card"><h3>Manage users</h3><p>Customer and shopkeeper account administration.</p><button class="outline" data-admin-action="users">Manage users</button></article>`;
 $("productGrid").innerHTML=`<article class="mini-card"><h3>Product catalogue</h3><p>${products.length} demo listings. Review reported products and category assignments.</p><button class="primary" data-admin-action="catalogue">Review catalogue</button></article><article class="mini-card"><h3>Offers & announcements</h3><p>Create or schedule marketplace-wide promotions.</p><button class="outline" data-admin-action="offers">Manage offers</button></article><article class="mini-card"><h3>Reports</h3><p>Sales, orders, stock and platform activity analytics.</p><button class="outline" data-admin-action="reports">View reports</button></article>`;
}
function renderShopkeeper(){
 $("heroTitle").innerHTML="Shopkeeper portal.<br><em>Your store, online.</em>";
 $("heroText").textContent="Add products, update prices and stock, and keep nearby customers informed.";
 $("categoryGrid").innerHTML=`<article class="mini-card"><h3>Add a product</h3><p>List a new item in your store catalogue.</p><button class="primary" id="addProductBtn">＋ Add product</button></article><article class="mini-card"><h3>Stock updates</h3><p>Change availability whenever your inventory changes.</p></article><article class="mini-card"><h3>Store profile</h3><p>Update store name, address, contact and opening hours.</p></article>`;
 $("shopGrid").innerHTML=`<article class="mini-card"><h3>My store dashboard</h3><p>Manage the products assigned to your shop.</p><button class="outline" id="myProductsBtn">Show my products</button></article><article class="mini-card"><h3>Orders</h3><p>Order management will connect to the backend.</p></article>`;
 $("productGrid").innerHTML=products.map(p=>`<article class="product-card"><div class="product-image">${p.icon}</div><h3>${p.name}</h3><p>${p.shop}</p><div class="price">₹${p.price} / ${p.unit}</div><span class="stock ${p.stock?"in":"out"}">${p.stock?"In stock":"Out of stock"}</span><div class="product-actions"><button class="outline" data-edit="${p.id}">Edit price / stock</button></div></article>`).join("");
}
function openAuth(role){$("authRole").value=role||"customer";$("authTitle").textContent=role==="admin"?"Admin access":role==="shopkeeper"?"Shopkeeper registration / login":"Customer login";$("authDialog").showModal();}
$("loginOpen").addEventListener("click",()=>openAuth("customer"));
document.querySelectorAll("[data-register]").forEach(b=>b.addEventListener("click",()=>openAuth(b.dataset.register)));
$("authForm").addEventListener("submit",e=>{e.preventDefault();const role=$("authRole").value;const name=$("authName").value.trim();if(!name||!$("authContact").value.trim())return; $("authDialog").close();toast(`Demo session opened for ${name} (${role}).`);showRole(role);});
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showRole(b.dataset.view)));
$("logoutBtn").addEventListener("click",()=>{showRole("customer");toast("Returned to customer home.");});
$("searchBtn").addEventListener("click",()=>{showRole("customer");renderProducts($("searchInput").value);$("products").scrollIntoView();});
$("searchInput").addEventListener("keydown",e=>{if(e.key==="Enter")$("searchBtn").click();});
$("stockFilter").addEventListener("change",()=>renderProducts($("searchInput").value));
$("locationSelect").addEventListener("change",e=>{$("locationLabel").textContent=e.target.value;toast(`Demo location changed to ${e.target.value}. Connect a location service for real nearby shops.`);});
$("languageSelect").addEventListener("change",e=>{currentLanguage=e.target.value;applyLanguage();toast(currentLanguage==="kn"?"ಭಾಷೆಯನ್ನು ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.":currentLanguage==="hi"?"भाषा हिन्दी में बदल दी गई है।":"Language changed to English.");});
document.addEventListener("click",e=>{
 const cat=e.target.closest("[data-category]");if(cat){$("searchInput").value=cat.dataset.category;showRole("customer");renderProducts(cat.dataset.category);$("products").scrollIntoView();return;}
 const add=e.target.closest("[data-add]");if(add){const id=Number(add.dataset.add);const p=products.find(x=>x.id===id);if(p&&p.stock){const existing=cart.find(x=>x.id===id);existing?existing.qty++:cart.push({id,qty:1});updateCart();toast(`${p.name} added to cart.`);}return;}
 const detail=e.target.closest("[data-details]");if(detail){const p=products.find(x=>x.id===Number(detail.dataset.details));if(p)toast(`${p.name}: ₹${p.price}/${p.unit} · ${p.stock?"In stock":"Out of stock"} at ${p.shop}`);return;}
 const edit=e.target.closest("[data-edit]");if(edit){const p=products.find(x=>x.id===Number(edit.dataset.edit));const price=prompt(`Enter new price for ${p.name}`,p.price);if(price!==null&&Number(price)>0){p.price=Number(price);const stock=confirm("Is this product currently in stock?");p.stock=stock;renderShopkeeper();toast("Product price and stock updated in this demo.");}return;}
 const admin=e.target.closest("[data-admin-action]");if(admin)toast(`${admin.dataset.adminAction}: connect this action to the admin backend.`);
 if(e.target.id==="addProductBtn"){const name=prompt("Product name");if(!name)return;const price=Number(prompt("Price in ₹"));if(!price||price<1)return;const unit=prompt("Unit (e.g. kg, pack, litre)","kg")||"unit";const stock=confirm("Is the product in stock?");products.unshift({id:Date.now(),name,price,unit,stock,icon:"🛒",category:"Other",shop:"My Demo Store"});renderShopkeeper();toast("Product added to the demo catalogue.");}
 if(e.target.id==="myProductsBtn")toast("Showing all demo products. Connect shop-specific accounts to filter securely.");
});
$("mobileMenu").addEventListener("click",()=>$("topNav").classList.toggle("open"));
renderCategories();renderShops();renderProducts();updateCart();

// Interface translations. Store names and product names remain as entered by each shop.
let currentLanguage = "en";
const translations = {
  en: {},
  kn: {
    "Home":"ಮುಖಪುಟ","Categories":"ವರ್ಗಗಳು","Nearby Shops":"ಹತ್ತಿರದ ಅಂಗಡಿಗಳು","Offers":"ಆಫರ್‌ಗಳು",
    "MY GRAMA MART":"ನನ್ನ ಗ್ರಾಮ ಮಾರ್ಟ್","My Account":"ನನ್ನ ಖಾತೆ","My Wishlist":"ನನ್ನ ಇಚ್ಛಾಪಟ್ಟಿ","My Cart":"ನನ್ನ ಕಾರ್ಟ್",
    "Grocery Categories":"ದಿನಸಿ ವರ್ಗಗಳು","Special Offers":"ವಿಶೇಷ ಆಫರ್‌ಗಳು","Help & Support":"ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ",
    "Ratings & Reviews":"ರೇಟಿಂಗ್ ಮತ್ತು ವಿಮರ್ಶೆಗಳು","PORTALS":"ಪೋರ್ಟಲ್‌ಗಳು","Customer Home":"ಗ್ರಾಹಕರ ಮುಖಪುಟ",
    "Shopkeeper Portal":"ಅಂಗಡಿ ಮಾಲೀಕರ ಪೋರ್ಟಲ್","Admin Dashboard":"ನಿರ್ವಾಹಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್","Logout":"ಲಾಗ್ ಔಟ್",
    "YOUR NEIGHBOURHOOD GROCERY MARKET":"ನಿಮ್ಮ ನೆರೆಹೊರೆಯ ದಿನಸಿ ಮಾರುಕಟ್ಟೆ","Fresh groceries.":"ತಾಜಾ ದಿನಸಿ ವಸ್ತುಗಳು.",
    "Closer to home.":"ನಿಮ್ಮ ಮನೆಯ ಹತ್ತಿರ.","Discover products and compare availability from grocery stores around your selected location.":"ನಿಮ್ಮ ಆಯ್ದ ಸ್ಥಳದ ಸುತ್ತಮುತ್ತಲಿನ ದಿನಸಿ ಅಂಗಡಿಗಳ ಉತ್ಪನ್ನಗಳು ಮತ್ತು ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
    "Search":"ಹುಡುಕಿ","Showing local demo results for":"ಸ್ಥಳೀಯ ಮಾದರಿ ಫಲಿತಾಂಶಗಳು:","Local discovery":"ಸ್ಥಳೀಯ ಹುಡುಕಾಟ",
    "Explore stores near you":"ನಿಮ್ಮ ಹತ್ತಿರದ ಅಂಗಡಿಗಳನ್ನು ನೋಡಿ","Multiple stores":"ಹಲವು ಅಂಗಡಿಗಳು","Choice in one place":"ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ಆಯ್ಕೆ",
    "Stock updates":"ಸ್ಟಾಕ್ ನವೀಕರಣಗಳು","Availability from shops":"ಅಂಗಡಿಗಳಲ್ಲಿನ ಲಭ್ಯತೆ","SHOP BY NEED":"ಅಗತ್ಯಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಖರೀದಿಸಿ",
    "Explore categories":"ವರ್ಗಗಳನ್ನು ಅನ್ವೇಷಿಸಿ","View all products →":"ಎಲ್ಲಾ ಉತ್ಪನ್ನಗಳನ್ನು ನೋಡಿ →",
    "AROUND YOUR AREA":"ನಿಮ್ಮ ಸುತ್ತಮುತ್ತ","Nearby grocery shops":"ಹತ್ತಿರದ ದಿನಸಿ ಅಂಗಡಿಗಳು","Sample shops · location selector":"ಮಾದರಿ ಅಂಗಡಿಗಳು · ಸ್ಥಳ ಆಯ್ಕೆ",
    "LOCAL SAVINGS":"ಸ್ಥಳೀಯ ಉಳಿತಾಯ","Good deals from neighbourhood stores":"ನೆರೆಹೊರೆಯ ಅಂಗಡಿಗಳ ಉತ್ತಮ ಕೊಡುಗೆಗಳು",
    "Look out for shop-specific offers and updated prices.":"ಅಂಗಡಿಗಳ ವಿಶೇಷ ಕೊಡುಗೆಗಳು ಮತ್ತು ನವೀಕರಿಸಿದ ಬೆಲೆಗಳನ್ನು ನೋಡಿ.",
    "FRESH PICKS":"ತಾಜಾ ಆಯ್ಕೆಗಳು","Available products near you":"ನಿಮ್ಮ ಹತ್ತಿರ ಲಭ್ಯವಿರುವ ಉತ್ಪನ್ನಗಳು",
    "All products":"ಎಲ್ಲಾ ಉತ್ಪನ್ನಗಳು","In stock":"ಸ್ಟಾಕ್‌ನಲ್ಲಿ ಇದೆ","Out of stock":"ಸ್ಟಾಕ್ ಇಲ್ಲ",
    "COMMUNITY VOICES":"ಗ್ರಾಹಕರ ಅಭಿಪ್ರಾಯಗಳು","What customers say":"ಗ್ರಾಹಕರು ಏನು ಹೇಳುತ್ತಾರೆ",
    "Need a hand?":"ಸಹಾಯ ಬೇಕೇ?","Questions about orders, stores or products?":"ಆರ್ಡರ್‌ಗಳು, ಅಂಗಡಿಗಳು ಅಥವಾ ಉತ್ಪನ್ನಗಳ ಬಗ್ಗೆ ಪ್ರಶ್ನೆಗಳಿವೆಯೇ?",
    "Contact support":"ಬೆಂಬಲ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ","YOUR SPACE":"ನಿಮ್ಮ ವಿಭಾಗ","Account & registrations":"ಖಾತೆ ಮತ್ತು ನೋಂದಣಿ",
    "Customer registration":"ಗ್ರಾಹಕರ ನೋಂದಣಿ","Create an account to save favourites and manage your cart.":"ಮೆಚ್ಚಿನ ಉತ್ಪನ್ನಗಳನ್ನು ಉಳಿಸಲು ಮತ್ತು ಕಾರ್ಟ್ ನಿರ್ವಹಿಸಲು ಖಾತೆ ರಚಿಸಿ.",
    "Register as customer":"ಗ್ರಾಹಕರಾಗಿ ನೋಂದಾಯಿಸಿ","Shopkeeper registration":"ಅಂಗಡಿ ಮಾಲೀಕರ ನೋಂದಣಿ",
    "Apply to list your store and manage products and stock.":"ನಿಮ್ಮ ಅಂಗಡಿಯನ್ನು ಸೇರಿಸಲು ಮತ್ತು ಉತ್ಪನ್ನಗಳು ಹಾಗೂ ಸ್ಟಾಕ್ ನಿರ್ವಹಿಸಲು ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.",
    "Register your shop":"ನಿಮ್ಮ ಅಂಗಡಿಯನ್ನು ನೋಂದಾಯಿಸಿ","Fresh from nearby stores":"ಹತ್ತಿರದ ಅಂಗಡಿಗಳಿಂದ ತಾಜಾ ವಸ್ತುಗಳು",
    "Login":"ಲಾಗಿನ್","Welcome to Grama Mart":"ಗ್ರಾಮ ಮಾರ್ಟ್‌ಗೆ ಸ್ವಾಗತ","Continue as":"ಮುಂದುವರಿಯುವುದು",
    "Customer":"ಗ್ರಾಹಕ","Shopkeeper":"ಅಂಗಡಿ ಮಾಲೀಕ","Admin":"ನಿರ್ವಾಹಕ","Your name":"ನಿಮ್ಮ ಹೆಸರು",
    "Enter your name":"ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ","Mobile number or email":"ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್",
    "Enter mobile or email":"ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್ ನಮೂದಿಸಿ","Continue to portal":"ಪೋರ್ಟಲ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ",
    "Product details":"ಉತ್ಪನ್ನದ ವಿವರಗಳು","Add to Cart":"ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ","Details":"ವಿವರಗಳು",
    "Vegetables":"ತರಕಾರಿಗಳು","Fruits":"ಹಣ್ಣುಗಳು","Rice & Grains":"ಅಕ್ಕಿ ಮತ್ತು ಧಾನ್ಯಗಳು","Dairy":"ಹಾಲು ಉತ್ಪನ್ನಗಳು",
    "Spices":"ಮಸಾಲೆಗಳು","Snacks":"ತಿಂಡಿಗಳು","Local store":"ಸ್ಥಳೀಯ ಅಂಗಡಿ","No matching products found. Try another search.":"ಹೊಂದುವ ಉತ್ಪನ್ನಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ಪದದಿಂದ ಹುಡುಕಿ.",
    "Admin control.":"ನಿರ್ವಾಹಕ ನಿಯಂತ್ರಣ.","One marketplace.":"ಒಂದೇ ಮಾರುಕಟ್ಟೆ.","Shopkeeper portal.":"ಅಂಗಡಿ ಮಾಲೀಕರ ಪೋರ್ಟಲ್.",
    "Your store, online.":"ನಿಮ್ಮ ಅಂಗಡಿ, ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ.","Add products, update prices and stock, and keep nearby customers informed.":"ಉತ್ಪನ್ನಗಳನ್ನು ಸೇರಿಸಿ, ಬೆಲೆ ಮತ್ತು ಸ್ಟಾಕ್ ನವೀಕರಿಸಿ, ಹತ್ತಿರದ ಗ್ರಾಹಕರಿಗೆ ಮಾಹಿತಿ ನೀಡಿ.",
    "Marketplace overview":"ಮಾರುಕಟ್ಟೆಯ ಅವಲೋಕನ","Customer orders":"ಗ್ರಾಹಕರ ಆರ್ಡರ್‌ಗಳು","Platform settings":"ವೇದಿಕೆಯ ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
    "Shop approvals":"ಅಂಗಡಿ ಅನುಮೋದನೆಗಳು","Review applications":"ಅರ್ಜಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ","Manage stores":"ಅಂಗಡಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ",
    "Manage users":"ಬಳಕೆದಾರರನ್ನು ನಿರ್ವಹಿಸಿ","Product catalogue":"ಉತ್ಪನ್ನಗಳ ಪಟ್ಟಿ","Review catalogue":"ಉತ್ಪನ್ನ ಪಟ್ಟಿಯನ್ನು ಪರಿಶೀಲಿಸಿ",
    "Offers & announcements":"ಆಫರ್‌ಗಳು ಮತ್ತು ಪ್ರಕಟಣೆಗಳು","Manage offers":"ಆಫರ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸಿ","Reports":"ವರದಿಗಳು","View reports":"ವರದಿಗಳನ್ನು ನೋಡಿ",
    "Add a product":"ಉತ್ಪನ್ನ ಸೇರಿಸಿ","Stock updates":"ಸ್ಟಾಕ್ ನವೀಕರಣಗಳು","Store profile":"ಅಂಗಡಿ ಪ್ರೊಫೈಲ್",
    "My store dashboard":"ನನ್ನ ಅಂಗಡಿಯ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್","Show my products":"ನನ್ನ ಉತ್ಪನ್ನಗಳನ್ನು ತೋರಿಸಿ",
    "Edit price / stock":"ಬೆಲೆ / ಸ್ಟಾಕ್ ಸಂಪಾದಿಸಿ","Orders":"ಆರ್ಡರ್‌ಗಳು","Home":"ಮುಖಪುಟ","Help":"ಸಹಾಯ",
    "Fresh groceries. Closer to home.":"ತಾಜಾ ದಿನಸಿ ವಸ್ತುಗಳು. ನಿಮ್ಮ ಮನೆಯ ಹತ್ತಿರ."
  },
  hi: {
    "Home":"होम","Categories":"श्रेणियाँ","Nearby Shops":"आस-पास की दुकानें","Offers":"ऑफ़र",
    "MY GRAMA MART":"मेरा ग्राम मार्ट","My Account":"मेरा खाता","My Wishlist":"मेरी पसंदीदा सूची","My Cart":"मेरी कार्ट",
    "Grocery Categories":"किराना श्रेणियाँ","Special Offers":"विशेष ऑफ़र","Help & Support":"सहायता और समर्थन",
    "Ratings & Reviews":"रेटिंग और समीक्षाएँ","PORTALS":"पोर्टल","Customer Home":"ग्राहक होम",
    "Shopkeeper Portal":"दुकानदार पोर्टल","Admin Dashboard":"एडमिन डैशबोर्ड","Logout":"लॉग आउट",
    "YOUR NEIGHBOURHOOD GROCERY MARKET":"आपके आस-पास का किराना बाज़ार","Fresh groceries.":"ताज़ा किराना।",
    "Closer to home.":"आपके घर के पास।","Discover products and compare availability from grocery stores around your selected location.":"अपने चुने हुए स्थान के आसपास की किराना दुकानों के उत्पाद और उपलब्धता देखें।",
    "Search":"खोजें","Showing local demo results for":"इस स्थान के नमूना परिणाम:","Local discovery":"स्थानीय खोज",
    "Explore stores near you":"अपने पास की दुकानें देखें","Multiple stores":"कई दुकानें","Choice in one place":"एक ही जगह पर विकल्प",
    "Stock updates":"स्टॉक अपडेट","Availability from shops":"दुकानों में उपलब्धता","SHOP BY NEED":"ज़रूरत के अनुसार खरीदें",
    "Explore categories":"श्रेणियाँ देखें","View all products →":"सभी उत्पाद देखें →",
    "AROUND YOUR AREA":"आपके आस-पास","Nearby grocery shops":"आस-पास की किराना दुकानें","Sample shops · location selector":"नमूना दुकानें · स्थान चुनें",
    "LOCAL SAVINGS":"स्थानीय बचत","Good deals from neighbourhood stores":"आस-पास की दुकानों से शानदार ऑफ़र",
    "Look out for shop-specific offers and updated prices.":"दुकानों के विशेष ऑफ़र और अपडेट की गई कीमतें देखें।",
    "FRESH PICKS":"ताज़ा विकल्प","Available products near you":"आपके पास उपलब्ध उत्पाद",
    "All products":"सभी उत्पाद","In stock":"स्टॉक में उपलब्ध","Out of stock":"स्टॉक में उपलब्ध नहीं",
    "COMMUNITY VOICES":"ग्राहकों की राय","What customers say":"ग्राहक क्या कहते हैं",
    "Need a hand?":"मदद चाहिए?","Questions about orders, stores or products?":"ऑर्डर, दुकानों या उत्पादों के बारे में सवाल हैं?",
    "Contact support":"सहायता से संपर्क करें","YOUR SPACE":"आपका स्थान","Account & registrations":"खाता और पंजीकरण",
    "Customer registration":"ग्राहक पंजीकरण","Create an account to save favourites and manage your cart.":"पसंदीदा चीज़ें सेव करने और कार्ट संभालने के लिए खाता बनाएँ।",
    "Register as customer":"ग्राहक के रूप में पंजीकरण करें","Shopkeeper registration":"दुकानदार पंजीकरण",
    "Apply to list your store and manage products and stock.":"अपनी दुकान जोड़ने और उत्पादों व स्टॉक का प्रबंधन करने के लिए आवेदन करें।",
    "Register your shop":"अपनी दुकान पंजीकृत करें","Fresh from nearby stores":"पास की दुकानों से ताज़ा सामान",
    "Login":"लॉगिन","Welcome to Grama Mart":"ग्राम मार्ट में आपका स्वागत है","Continue as":"इस रूप में जारी रखें",
    "Customer":"ग्राहक","Shopkeeper":"दुकानदार","Admin":"एडमिन","Your name":"आपका नाम",
    "Enter your name":"अपना नाम लिखें","Mobile number or email":"मोबाइल नंबर या ईमेल",
    "Enter mobile or email":"मोबाइल नंबर या ईमेल लिखें","Continue to portal":"पोर्टल पर जाएँ",
    "Product details":"उत्पाद विवरण","Add to Cart":"कार्ट में जोड़ें","Details":"विवरण",
    "Vegetables":"सब्ज़ियाँ","Fruits":"फल","Rice & Grains":"चावल और अनाज","Dairy":"डेयरी",
    "Spices":"मसाले","Snacks":"नाश्ता","Local store":"स्थानीय दुकान","No matching products found. Try another search.":"कोई मेल खाता उत्पाद नहीं मिला। दूसरी खोज करें।",
    "Admin control.":"एडमिन नियंत्रण.","One marketplace.":"एक बाज़ार.","Shopkeeper portal.":"दुकानदार पोर्टल.",
    "Your store, online.":"आपकी दुकान, ऑनलाइन।","Add products, update prices and stock, and keep nearby customers informed.":"उत्पाद जोड़ें, कीमतें और स्टॉक अपडेट करें और आस-पास के ग्राहकों को जानकारी दें।",
    "Marketplace overview":"बाज़ार का अवलोकन","Customer orders":"ग्राहक ऑर्डर","Platform settings":"प्लेटफ़ॉर्म सेटिंग्स",
    "Shop approvals":"दुकान की मंज़ूरी","Review applications":"आवेदन देखें","Manage stores":"दुकानें प्रबंधित करें",
    "Manage users":"उपयोगकर्ता प्रबंधित करें","Product catalogue":"उत्पाद सूची","Review catalogue":"उत्पाद सूची की समीक्षा करें",
    "Offers & announcements":"ऑफ़र और घोषणाएँ","Manage offers":"ऑफ़र प्रबंधित करें","Reports":"रिपोर्ट","View reports":"रिपोर्ट देखें",
    "Add a product":"उत्पाद जोड़ें","Store profile":"दुकान प्रोफ़ाइल",
    "My store dashboard":"मेरी दुकान का डैशबोर्ड","Show my products":"मेरे उत्पाद दिखाएँ",
    "Edit price / stock":"कीमत / स्टॉक संपादित करें","Orders":"ऑर्डर","Home":"होम","Help":"सहायता",
    "Fresh groceries. Closer to home.":"ताज़ा किराना। आपके घर के पास।"
  }
};
const originalTextNodes = new WeakMap();
function applyLanguage(){
  const dict = translations[currentLanguage] || translations.en;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
    if(!originalTextNodes.has(node)) originalTextNodes.set(node,node.nodeValue);
    const original=originalTextNodes.get(node);
    const trimmed=original.trim();
    if(!trimmed) continue;
    const translated=dict[trimmed] || trimmed;
    node.nodeValue=original.replace(trimmed,translated);
  }
  const placeholderMap={
    "Search rice, milk, vegetables...": currentLanguage==="kn"?"ಅಕ್ಕಿ, ಹಾಲು, ತರಕಾರಿಗಳನ್ನು ಹುಡುಕಿ...":currentLanguage==="hi"?"चावल, दूध, सब्ज़ियाँ खोजें...":"Search rice, milk, vegetables...",
    "Enter your name":dict["Enter your name"]||"Enter your name",
    "Enter mobile or email":dict["Enter mobile or email"]||"Enter mobile or email"
  };
  document.querySelectorAll("input[placeholder]").forEach(el=>{const original=el.dataset.originalPlaceholder||el.placeholder;el.dataset.originalPlaceholder=original;el.placeholder=placeholderMap[original]||original;});
  document.documentElement.lang=currentLanguage==="kn"?"kn":currentLanguage==="hi"?"hi":"en";
}
const languageObserver = new MutationObserver(()=>applyLanguage());
languageObserver.observe(document.getElementById("mainContent"),{childList:true,subtree:true});
languageObserver.observe(document.getElementById("sidebar"),{childList:true,subtree:true});
languageObserver.observe(document.getElementById("authDialog"),{childList:true,subtree:true});

applyLanguage();
