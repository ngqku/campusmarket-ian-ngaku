let currentCategory = 'all';

function setCategory(categoryName, clickedElement) {
  currentCategory = categoryName;

  const pills = document.querySelectorAll('.filter-pill');
  pills.forEach(pill => pill.classList.remove('active'));
  clickedElement.classList.add('active');

 
  filterProducts();
}

// Products that came back from fetch (empty until it succeeds)
let products = [];

//Filtering product cards based on serch input
function filterProducts() {
  const searchInput = document.getElementById('search-input');
  const searchQuery = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const productCards = document.querySelectorAll('.product-card');

  if (productCards.length === 0) return;

  // Step 1: Check if any product title matches the typed search query
  let titleMatchFound = false;

  if (searchQuery !== '') {
    for (const card of productCards) {
      const title = card.querySelector('.product-title')?.textContent.toLowerCase() || '';
      if (title.includes(searchQuery)) {
        titleMatchFound = true;
        break; 
      }
    }
  }

  // Step 2: Loop through the rendered cards and apply display logic
  const matches = []; // shared with the gallery
  let visibleCount = 0;

  for (const card of productCards) {
    const cardCategory = (card.getAttribute('data-category') || '').toLowerCase();
    const cardTitle = card.querySelector('.product-title')?.textContent.toLowerCase() || '';

    // A. Match active category pill selection
    const matchesPillCategory =
      currentCategory === 'all' || cardCategory === currentCategory.toLowerCase();

    // B. Match search input (Title match first, Category fallback second)
    let matchesSearch = true;

    if (searchQuery !== '') {
      if (titleMatchFound) {
        // Direct title match
        matchesSearch = cardTitle.includes(searchQuery);
      } else {
        // Fallback: No titles matched, check if search word matches category name
        matchesSearch = cardCategory.includes(searchQuery);
      }
    }

    // C. Apply display state
    if (matchesPillCategory && matchesSearch) {
      card.style.display = 'block';
      visibleCount++;
      const product = products.find(item => String(item.id) === card.id.replace('product-', ''));
      if (product) matches.push(product);
    } else {
      card.style.display = 'none';
    }
  }

  // Step 3: Toggle empty state message if 0 products match
  const noResultsMsg = document.getElementById('no-results-msg');
  if (noResultsMsg) {
    noResultsMsg.style.display = (visibleCount === 0) ? 'block' : 'none';
  }

  // Step 4: The gallery shows the same filtered products
  updateGallery(matches);
}

// Global Cart State Array
let cartItems = [];

/**
 * Validation: returns a message explaining what is wrong, or '' if the quantity is valid
 */
function getQuantityError(value, maxStock) {
  const text = value.trim();

  if (text === '') {
    return 'Quantity is empty. Enter a number of at least 1.';
  } else if (isNaN(Number(text))) {
    return 'Quantity must be a number, for example 1.';
  } else if (Number(text) < 0) {
    return 'Quantity cannot be negative.';
  } else if (Number(text) === 0) {
    return 'Quantity cannot be zero.';
  } else if (!Number.isInteger(Number(text))) {
    return 'Quantity must be a whole number.';
  } else if (Number(text) > maxStock) {
    return `Only ${maxStock} available. Enter ${maxStock} or less.`;
  }
  return '';
}

// Shows or hides the message under a card (CSS animates the change)
function setQuantityError(productId, message) {
  const errorMsgEl = document.getElementById(`qty-error-${productId}`);
  if (!errorMsgEl) return;

  if (message) {
    errorMsgEl.textContent = message;
    errorMsgEl.classList.add('show');
  } else {
    errorMsgEl.classList.remove('show');
  }
}

/**
 * Triggered on "Add to cart" button click.
 * Increments quantity by 1 on every press, updates card price display,
 * and syncs with persistent cart drawer & header badge.
 */
function addToCart(productId) {
  const card = document.getElementById(`product-${productId}`);
  const qtyInput = document.getElementById(`qty-input-${productId}`);

  if (!card || !qtyInput) return;

  // 1. Read product-specific max stock from data-stock attribute
  const maxStock = parseInt(card.getAttribute('data-stock')) || 1;
  // An invalid typed value counts as 0
  const currentQty = getQuantityError(qtyInput.value, maxStock) ? 0 : Number(qtyInput.value);

  // 2. VALIDATION: Check against item's specific stock limit
  if (currentQty >= maxStock) {
    setQuantityError(productId, `Sold Out: only ${maxStock} available.`);
    return; // Stop execution
  }

  // 3. Increment, then validate and calculate
  qtyInput.value = currentQty + 1;
  syncQtyInput(productId);
}

/**
 * Keeps card total and cart state synchronized if user manually types into the input box.
 * Only a quantity that passes validation is included in the totals.
 */
function syncQtyInput(productId) {
  const card = document.getElementById(`product-${productId}`);
  const qtyInput = document.getElementById(`qty-input-${productId}`);
  const totalDisplay = document.getElementById(`total-price-${productId}`);

  if (!card || !qtyInput || !totalDisplay) return;

  const maxStock = parseInt(card.getAttribute('data-stock')) || 1;
  const errorMessage = getQuantityError(qtyInput.value, maxStock);
  const qty = errorMessage ? 0 : Number(qtyInput.value);

  setQuantityError(productId, errorMessage && `${errorMessage} This item is not in your total.`);

  const priceText = card.querySelector('.product-price').textContent;
  const unitPrice = parseFloat(priceText.replace(/[^0-9.]/g, '')) || 0;
  totalDisplay.textContent = (unitPrice * qty).toLocaleString();

  const existingIndex = cartItems.findIndex(item => item.id === productId);

  if (qty === 0) {
    if (existingIndex > -1) cartItems.splice(existingIndex, 1);
  } else {
    const title = card.querySelector('.product-title').textContent.trim();
    if (existingIndex > -1) {
      cartItems[existingIndex].qty = qty;
    } else {
      cartItems.push({ id: productId, title, price: unitPrice, qty });
    }
  }

  renderCartDrawer();
}

/**
 * Removes an item from the cart drawer and resets its card counters back to 0
 */
function removeFromCart(productId) {
  // Remove item from state
  cartItems = cartItems.filter(item => item.id !== productId);

  // Reset product card counters back to zero
  const qtyInput = document.getElementById(`qty-input-${productId}`);
  const totalDisplay = document.getElementById(`total-price-${productId}`);

  if (qtyInput) qtyInput.value = 0;
  if (totalDisplay) totalDisplay.textContent = "0.0";
  setQuantityError(productId, '');

  renderCartDrawer();
}

/**
 * Renders slide-out cart contents and updates global header counters
 */
function renderCartDrawer() {
  const container = document.getElementById('cart-items-list');
  let totalCost = 0;
  let totalItemCount = 0;

  // Empty the list, then rebuild it with DOM methods
  container.replaceChildren();

  if (cartItems.length === 0) {
    container.append(makeElement('p', 'empty-cart-msg', 'Your cart is currently empty.'));
  } else {
    for (let i = 0; i < cartItems.length; i++) {
      const item = cartItems[i];
      const itemSubtotal = item.price * item.qty;
      totalCost += itemSubtotal;
      totalItemCount += item.qty;

      const details = makeElement('p', '', `Qty: ${item.qty} × KES ${item.price.toLocaleString()} = `);
      details.append(makeElement('strong', '', `KES ${itemSubtotal.toLocaleString()}`));

      const info = makeElement('div', 'cart-item-info');
      info.append(makeElement('h4', '', item.title), details);

      const removeButton = makeElement('button', 'cart-item-remove-btn', 'Remove');
      removeButton.addEventListener('click', () => removeFromCart(item.id));

      const row = makeElement('div', 'cart-item-row');
      row.append(info, removeButton);
      container.append(row);
    }
  }

  // Update persistent header button counters
  document.getElementById('global-cart-count').textContent = totalItemCount;
  document.getElementById('global-cart-total').textContent = totalCost.toLocaleString();
  document.getElementById('drawer-cart-total').textContent = totalCost.toLocaleString();
}

/**
 * Toggles visibility of the cart drawer
 */
function toggleCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const overlay = document.getElementById('cart-overlay');

  if (drawer && overlay) {
    drawer.classList.toggle('active');
    overlay.classList.toggle('active');
  }
}


// ----------------------------------------------------------------------------
// Loading the catalog from products.json
// ----------------------------------------------------------------------------

// Small helper: creates an element with an optional class and text
function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createMetaItem(icon, content) {
  const item = makeElement('div', 'student-meta-item');
  const iconEl = makeElement('span', 'meta-icon', icon);
  iconEl.setAttribute('aria-hidden', 'true');
  item.append(iconEl, content);
  return item;
}

// Builds one product card from one product object
function createProductCard(product) {
  const card = makeElement('article', 'product-card');
  card.id = `product-${product.id}`;
  card.setAttribute('data-category', product.category);
  card.setAttribute('data-stock', product.stock);

  const badgeClass = 'badge-' + product.condition.toLowerCase().replace(' ', '-');
  const badge = makeElement('span', `condition-badge ${badgeClass}`, product.condition);

  // Image
  const imageBox = makeElement('div', 'card-image');
  const image = makeElement('img', 'product-image');
  image.src = product.image;
  image.alt = product.alt;
  imageBox.append(image);

  // Card body
  const body = makeElement('div', 'card-body');
  const price = makeElement('div', 'product-price');
  price.append(makeElement('span', 'currency-label', 'KES'), ` ${product.price.toLocaleString('en-US')}`);
  body.append(
    makeElement('span', 'card-category-tag', product.categoryLabel),
    makeElement('h2', 'product-title', product.title),
    price,
    makeElement('p', 'product-description', product.description)
  );

  // Stock
  const stockInfo = makeElement('p', 'product-stock-info', `${product.stockLabel}: `);
  const stockCount = makeElement('strong', '', product.stock);
  stockCount.id = `stock-count-${product.id}`;
  stockInfo.append(stockCount);

  // Seller details
  const studentInfo = makeElement('div', 'student-info-block');
  const nameRow = makeElement('div', 'student-name-row');
  const dot = makeElement('span', 'verified-dot');
  dot.title = 'Verified University Student';
  dot.setAttribute('aria-hidden', 'true');
  nameRow.append(dot, makeElement('span', '', product.seller));

  const phoneLink = makeElement('a', 'student-phone-link', product.phone);
  phoneLink.href = 'tel:' + product.phone.replaceAll(' ', '');

  studentInfo.append(
    nameRow,
    createMetaItem('\u{1F4CD}', makeElement('span', '', product.location)),
    createMetaItem('\u260E', phoneLink)
  );

  // Add to cart button
  const actionBlock = makeElement('div', 'card-action-block');
  const button = makeElement('button', 'btn-addtocart', 'Add to cart');
  button.type = 'button';
  button.id = `btn-addtocart-${product.id}`;
  button.addEventListener('click', () => addToCart(product.id));
  actionBlock.append(button);

  const footer = makeElement('div', 'card-footer-split');
  footer.append(studentInfo, actionBlock);

  // Quantity and total
  const calcBox = makeElement('div', 'live-calc-box');
  calcBox.style.cssText = 'margin-top: 0rem; padding: 0.75rem; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;';

  const label = makeElement('label', '', 'Quantity:');
  label.htmlFor = `qty-input-${product.id}`;
  label.style.cssText = 'font-size: 0.85rem; font-weight: 600;';

  const qtyInput = makeElement('input');
  qtyInput.type = 'text';          // text, so that invalid typing can be validated
  qtyInput.inputMode = 'numeric';  // number keypad on phones
  qtyInput.id = `qty-input-${product.id}`;
  qtyInput.value = 0;
  qtyInput.addEventListener('input', () => syncQtyInput(product.id));
  qtyInput.style.cssText = 'width: 60px; padding: 0.25rem; margin: 0 0.5rem;';

  const totalText = makeElement('span', '', 'Total: KES ');
  totalText.style.cssText = 'font-size: 0.9rem; font-weight: 600;';
  const total = makeElement('span', '', '0.0');
  total.id = `total-price-${product.id}`;
  totalText.append(total);

  calcBox.append(label, ' ', qtyInput, ' ', totalText);

  // Message that addToCart() shows when the stock limit is reached
  const qtyError = makeElement('p', 'field-error');
  qtyError.setAttribute('role', 'alert');
  qtyError.id = `qty-error-${product.id}`;

  card.append(badge, imageBox, body, stockInfo, footer, calcBox, qtyError);
  return card;
}

async function loadProducts() {
  const grid = document.getElementById('product-grid');
  const status = document.getElementById('load-status');
  if (!grid || !status) return;

  try {
    // 1. Call fetch and wait for the response
    const response = await fetch('products.json');

    // 2. Check the response before reading it
    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    // 3. Parse the JSON
    const data = await response.json();
    products = data.products;

    // 4. Build the DOM
    products.forEach(product => grid.append(createProductCard(product)));
    document.getElementById('results-total').textContent = products.length;
    status.style.display = 'none';

    // Apply any category or search chosen while loading
    filterProducts();

    // Links like catalog.html#product-3 can only scroll once the card exists
    const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (target) target.scrollIntoView();

  } catch (error) {
    console.error(error);
    status.textContent = `Sorry, we could not load the products. ${error.message}. Please refresh the page to try again.`;
    status.classList.add('error');
  }
}

// ----------------------------------------------------------------------------
// Gallery: displays whatever filterProducts() passes to it
// ----------------------------------------------------------------------------
let galleryItems = [];
let galleryIndex = 0;

function updateGallery(items) {
  galleryItems = items;
  galleryIndex = 0;
  showGalleryImage();
}

function showGalleryImage() {
  const gallery = document.getElementById('gallery');
  if (!gallery) return;

  // Nothing matches the filter, so there is nothing to show
  gallery.hidden = galleryItems.length === 0;
  if (gallery.hidden) return;

  const product = galleryItems[galleryIndex];
  const image = document.getElementById('gallery-image');
  image.src = product.image;
  image.alt = product.alt;
  document.getElementById('gallery-caption').textContent =
    `${product.title} (${galleryIndex + 1} of ${galleryItems.length})`;
}

function moveGallery(step) {
  // Adding the length before % makes both ends wrap around
  galleryIndex = (galleryIndex + step + galleryItems.length) % galleryItems.length;
  showGalleryImage();
}

// ----------------------------------------------------------------------------
// Event listeners
// ----------------------------------------------------------------------------
document.querySelectorAll('.filter-pill').forEach(pill => {
  pill.addEventListener('click', event => {
    event.preventDefault();
    setCategory(pill.getAttribute('data-category'), pill);
  });
});

document.querySelectorAll('.btn-addtocart').forEach(button => {
  button.addEventListener('click', event => {
    event.preventDefault();
    addToCart(Number(button.id.replace('btn-addtocart-', '')));
  });
});
document.getElementById('cart-nav-btn').addEventListener('click', toggleCartDrawer);
document.getElementById('search-input').addEventListener('input', filterProducts);
document.querySelector('.cart-close-btn').addEventListener('click', toggleCartDrawer);
document.getElementById('cart-overlay').addEventListener('click', toggleCartDrawer);
document.querySelector('.btn-checkout').addEventListener('click', () => alert('Proceeding to student seller hand-off!'));
document.getElementById('gallery-prev')?.addEventListener('click', () => moveGallery(-1));
document.getElementById('gallery-next')?.addEventListener('click', () => moveGallery(1));

loadProducts();
