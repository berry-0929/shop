import { filterProducts } from './search.js';
import { toggleFavorite as toggleFavoriteId } from './favorites.js';
import { initializeAuth } from './auth.js';
import {
  addItem,
  countProducts,
  MAX_QTY,
  MIN_QTY,
  removeItem,
  setQuantity,
  summarize,
} from './cart.js';
import { loadCart, saveCart } from './storage.js';

const productList = document.querySelector('#products');
const message = document.querySelector('#message');
const count = document.querySelector('#count');
const searchForm = document.querySelector('#search-form');
const searchInput = document.querySelector('#search');
const popularSection = document.querySelector('.hero-popular');
const popularProductList = document.querySelector('#popular-products');
const popularPosition = document.querySelector('#popular-position');
const popularPrevious = document.querySelector('#popular-previous');
const popularNext = document.querySelector('#popular-next');
const cartList = document.querySelector('#cart');
const summary = document.querySelector('#summary');
const orderOpenButton = document.querySelector('#order-open');
const orderDialog = document.querySelector('#order-dialog');
const orderForm = document.querySelector('#order-form');
const orderRecipientName = document.querySelector('#order-recipient-name');
const orderRecipientPhone = document.querySelector('#order-recipient-phone');
const orderRecipientAddress = document.querySelector('#order-recipient-address');
const orderStatus = document.querySelector('#order-status');
const orderSubmit = document.querySelector('#order-submit');
const orderCancel = document.querySelector('#order-cancel');
const orderClose = document.querySelector('#order-close');
const favoritesList = document.querySelector('#favorites');
const favoritesEmpty = document.querySelector('#favorites-empty');
const favoritesPanel = document.querySelector('#favorites-panel');
const favoritesToggle = document.querySelector('#favorites-toggle');
const cartPanel = document.querySelector('#cart-panel');
const cartToggle = document.querySelector('#cart-toggle');
const cartBadge = document.querySelector('#cart-badge');
const addToCartDialog = document.querySelector('#add-to-cart-dialog');
const addToCartForm = document.querySelector('#add-to-cart-form');
const addToCartProduct = document.querySelector('#add-to-cart-product');
const addToCartQuantity = document.querySelector('#add-to-cart-quantity');
const cancelAddToCart = document.querySelector('#cancel-add-to-cart');
let pendingProduct = null;
const productImages = {
  P01: './images/mug.png',
  P02: './images/pouch.png',
  P03: './images/note.png',
};

async function submitOrderRequest(orderData) {
  let response;
  try {
    response = await fetch('/api/orders', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData),
    });
  } catch (error) {
    throw new Error('주문 서버에 연결할 수 없습니다. 로컬 서버를 확인해 주세요.', { cause: error });
  }

  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error('서버 응답 형식이 올바르지 않습니다.', { cause: error });
  }

  if (!response.ok) {
    throw new Error(result.error || '주문을 접수하지 못했습니다.');
  }

  if (
    !result.order
    || !Number.isSafeInteger(result.order.id)
    || !Number.isSafeInteger(result.order.total)
    || result.order.total < 0
  ) {
    throw new Error('주문 응답 형식이 올바르지 않습니다.');
  }

  return result.order;
}

function updateHeaderPanel(toggle, panel, isOpen, openLabel, closeLabel) {
  panel.hidden = !isOpen;
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.setAttribute('aria-label', isOpen ? closeLabel : openLabel);

  if (toggle === cartToggle) {
    updateCartToggleLabel();
  }
}

function updateCartToggleLabel() {
  const isOpen = cartToggle.getAttribute('aria-expanded') === 'true';
  const itemCount = Number(cartBadge.textContent);
  const countLabel = itemCount > 0 ? `, 상품 ${itemCount}개` : '';
  cartToggle.setAttribute(
    'aria-label',
    `장바구니 ${isOpen ? '닫기' : '열기'}${countLabel}`,
  );
}

favoritesToggle.addEventListener('click', () => {
  const isOpen = favoritesToggle.getAttribute('aria-expanded') !== 'true';
  updateHeaderPanel(favoritesToggle, favoritesPanel, isOpen, '찜 목록 열기', '찜 목록 닫기');
  favoritesToggle.textContent = isOpen ? '♥' : '♡';

  if (isOpen) {
    updateHeaderPanel(cartToggle, cartPanel, false, '장바구니 열기', '장바구니 닫기');
  }
});

cartToggle.addEventListener('click', () => {
  const isOpen = cartToggle.getAttribute('aria-expanded') !== 'true';
  updateHeaderPanel(cartToggle, cartPanel, isOpen, '장바구니 열기', '장바구니 닫기');

  if (isOpen) {
    updateHeaderPanel(favoritesToggle, favoritesPanel, false, '찜 목록 열기', '찜 목록 닫기');
    favoritesToggle.textContent = '♡';
  }
});

cancelAddToCart.addEventListener('click', () => {
  addToCartDialog.close();
});

addToCartDialog.addEventListener('close', () => {
  pendingProduct = null;
  addToCartProduct.textContent = '상품 수량을 선택해 주세요.';
});

orderCancel.addEventListener('click', () => {
  orderDialog.close();
});

orderClose.addEventListener('click', () => {
  orderDialog.close();
});

orderDialog.addEventListener('close', () => {
  orderForm.reset();
  orderForm.hidden = false;
  orderSubmit.disabled = false;
  orderCancel.disabled = false;
  orderClose.hidden = true;
  orderStatus.textContent = '';
  delete orderStatus.dataset.state;
});

orderDialog.addEventListener('cancel', (event) => {
  if (orderSubmit.disabled) {
    event.preventDefault();
  }
});

function createProductCard(product, onAdd, isFavorite, onToggleFavorite) {
  const card = document.createElement('li');
  card.className = 'product-card';
  card.id = `product-${product.id}`;
  card.tabIndex = -1;

  const artwork = document.createElement('div');
  artwork.className = 'product-art';

  if (productImages[product.id]) {
    const image = document.createElement('img');
    image.src = productImages[product.id];
    image.alt = `${product.name} 상품 사진`;
    image.loading = 'lazy';
    artwork.append(image);
  }

  const details = document.createElement('div');
  details.className = 'product-details';

  const titleGroup = document.createElement('div');
  const name = document.createElement('h3');
  name.className = 'product-name';
  name.textContent = product.name;

  titleGroup.append(name);

  const price = document.createElement('p');
  price.className = 'product-price';
  price.textContent = `${product.price.toLocaleString('ko-KR')}원`;

  const addButton = document.createElement('button');
  addButton.className = 'product-add-button';
  addButton.type = 'button';
  addButton.textContent = `${product.name} 담기`;
  addButton.addEventListener('click', onAdd);

  const favoriteButton = document.createElement('button');
  favoriteButton.className = 'product-favorite-button';
  favoriteButton.type = 'button';
  favoriteButton.textContent = isFavorite ? '♥' : '♡';
  favoriteButton.setAttribute(
    'aria-label',
    isFavorite ? `${product.name} 찜 해제` : `${product.name} 찜하기`,
  );
  favoriteButton.setAttribute('aria-pressed', String(isFavorite));
  favoriteButton.addEventListener('click', onToggleFavorite);

  artwork.append(favoriteButton);
  details.append(titleGroup, price, addButton);
  card.append(artwork, details);
  return card;
}

async function loadProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      count.textContent = '상품 0개';
      productList.replaceChildren();
      return;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      message.textContent = '상품 데이터 형식이 올바르지 않습니다.';
      count.textContent = '상품 0개';
      productList.replaceChildren();
      return;
    }

    const originalProducts = products.filter(
      (product) => Number.isInteger(product?.price) && product.price >= 0,
    );
    const popularProducts = originalProducts.slice(0, 3);
    const restoredCart = loadCart(localStorage, originalProducts);
    const state = { cart: restoredCart.cart, favorites: new Set() };
    let popularIndex = 0;

    function renderCart() {
      const itemCount = countProducts(state.cart);
      cartBadge.textContent = String(itemCount);
      cartBadge.hidden = itemCount === 0;
      orderOpenButton.hidden = state.cart.length === 0;
      updateCartToggleLabel();

      if (state.cart.length === 0) {
        cartList.replaceChildren();
        summary.textContent = '장바구니가 비어 있습니다.';
        return;
      }

      const cartRows = state.cart.map((cartItem) => {
        const product = originalProducts.find((item) => item.id === cartItem.productId);
        const row = document.createElement('li');
        const details = document.createElement('p');
        details.textContent = `${product.name} - ${product.price.toLocaleString('ko-KR')}원`;

        const quantityId = `cart-quantity-${product.id}`;
        const quantityLabel = document.createElement('label');
        quantityLabel.htmlFor = quantityId;
        quantityLabel.textContent = `${product.name} 수량`;

        const quantityInput = document.createElement('input');
        quantityInput.id = quantityId;
        quantityInput.type = 'number';
        quantityInput.min = String(MIN_QTY);
        quantityInput.max = String(MAX_QTY);
        quantityInput.step = '1';
        quantityInput.value = String(cartItem.quantity);
        quantityInput.addEventListener('change', () => {
          update(() => setQuantity(state.cart, cartItem.productId, Number(quantityInput.value)));
        });

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.textContent = `${product.name} 삭제`;
        removeButton.addEventListener('click', () => {
          update(() => removeItem(state.cart, cartItem.productId));
        });

        const quantityControl = document.createElement('div');
        quantityControl.className = 'cart-quantity-control';
        quantityControl.append(quantityLabel, quantityInput, removeButton);

        row.append(details, quantityControl);
        return row;
      });

      cartList.replaceChildren(...cartRows);
      const totals = summarize(state.cart, originalProducts);
      summary.textContent = `소계 ${totals.subtotal.toLocaleString('ko-KR')}원 · 배송비 ${totals.shipping.toLocaleString('ko-KR')}원 · 합계 ${totals.payable.toLocaleString('ko-KR')}원`;
    }

    function update(change, successMessage = '') {
      try {
        state.cart = change();
        saveCart(localStorage, state.cart);
      } catch (error) {
        if (!(error instanceof RangeError)) {
          throw error;
        }

        message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
        renderCart();
        return false;
      }

      message.textContent = successMessage;
      renderCart();
      return true;
    }

    orderOpenButton.addEventListener('click', () => {
      if (state.cart.length === 0) {
        return;
      }

      orderForm.reset();
      orderStatus.textContent = '';
      delete orderStatus.dataset.state;
      orderDialog.showModal();
      orderRecipientName.focus();
    });

    orderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!orderForm.reportValidity()) {
        return;
      }
      if (state.cart.length === 0) {
        orderStatus.textContent = '주문할 상품을 장바구니에 담아 주세요.';
        orderStatus.dataset.state = 'error';
        return;
      }

      orderSubmit.disabled = true;
      orderCancel.disabled = true;
      orderStatus.textContent = '주문을 접수하고 있습니다.';
      delete orderStatus.dataset.state;
      try {
        const order = await submitOrderRequest({
          recipient: {
            name: orderRecipientName.value,
            phone: orderRecipientPhone.value,
            address: orderRecipientAddress.value,
          },
          items: state.cart.map(({ productId, quantity }) => ({ productId, quantity })),
        });

        state.cart = [];
        renderCart();
        let cartClearWarning = '';
        try {
          saveCart(localStorage, state.cart);
        } catch (error) {
          console.error('주문 후 저장된 장바구니를 비우지 못했습니다.', error);
          cartClearWarning = ' 장바구니를 브라우저 저장 공간에서 비우지 못했습니다.';
        }

        orderForm.hidden = true;
        orderClose.hidden = false;
        orderStatus.textContent = `주문이 접수되었습니다. 주문 번호 ${order.id}, 합계 ${order.total.toLocaleString('ko-KR')}원입니다. 실제 결제는 진행되지 않았습니다.${cartClearWarning}`;
      } catch (error) {
        orderStatus.textContent = error.message;
        orderStatus.dataset.state = 'error';
      } finally {
        if (!orderForm.hidden) {
          orderSubmit.disabled = false;
          orderCancel.disabled = false;
        }
      }
    });

    function requestAddToCart(product) {
      pendingProduct = product;
      addToCartProduct.textContent = `${product.name}의 수량을 선택해 주세요.`;
      addToCartQuantity.value = '1';
      addToCartDialog.showModal();
      addToCartQuantity.focus();
    }

    addToCartForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!addToCartForm.reportValidity()) {
        return;
      }

      if (!pendingProduct) {
        message.textContent = '장바구니에 담을 상품을 선택하지 못했습니다.';
        return;
      }

      const product = pendingProduct;
      const quantity = Number(addToCartQuantity.value);
      const wasAdded = update(
        () => addItem(state.cart, product.id, quantity),
        `${product.name} ${quantity}개를 장바구니에 담았습니다.`,
      );

      if (!wasAdded) {
        return;
      }

      addToCartDialog.close();
      updateHeaderPanel(cartToggle, cartPanel, true, '장바구니 열기', '장바구니 닫기');
      updateHeaderPanel(favoritesToggle, favoritesPanel, false, '찜 목록 열기', '찜 목록 닫기');
      favoritesToggle.textContent = '♡';
    });

    function renderProducts(productsToRender) {
      productList.replaceChildren(...productsToRender.map((product) => (
        createProductCard(product, () => {
          requestAddToCart(product);
        }, state.favorites.has(product.id), () => toggleFavorite(product.id))
      )));
      count.textContent = `상품 ${productsToRender.length}개`;
    }

    function renderPopularProducts() {
      const product = popularProducts[popularIndex];
      if (!product) {
        popularProductList.replaceChildren();
        popularPosition.textContent = '상품 없음';
        popularPrevious.disabled = true;
        popularNext.disabled = true;
        return;
      }

      const card = document.createElement('li');
      card.className = 'popular-card';
      const link = document.createElement('a');
      link.className = 'popular-card-link';
      link.href = `#product-${product.id}`;
      link.addEventListener('click', () => {
        if (searchInput.value.trim()) {
          searchInput.value = '';
          message.textContent = '';
          renderProducts(originalProducts);
        }
      });

      if (productImages[product.id]) {
        const image = document.createElement('img');
        image.src = productImages[product.id];
        image.alt = `${product.name} 상품 사진`;
        link.append(image);
      }

      const details = document.createElement('div');
      details.className = 'popular-details';

      const name = document.createElement('h3');
      name.textContent = product.name;

      const price = document.createElement('p');
      price.textContent = `${product.price.toLocaleString('ko-KR')}원`;

      details.append(name, price);
      link.append(details);
      card.append(link);
      popularProductList.replaceChildren(card);
      popularPosition.textContent = `${String(popularIndex + 1).padStart(2, '0')} / ${String(popularProducts.length).padStart(2, '0')}`;
      popularPrevious.disabled = popularProducts.length < 2;
      popularNext.disabled = popularProducts.length < 2;
    }

    function showPopularProduct(index) {
      if (popularProducts.length < 2) {
        return;
      }

      popularIndex = (index + popularProducts.length) % popularProducts.length;
      renderPopularProducts();
    }

    popularPrevious.addEventListener('click', () => {
      showPopularProduct(popularIndex - 1);
    });

    popularNext.addEventListener('click', () => {
      showPopularProduct(popularIndex + 1);
    });

    function renderFavorites() {
      const favoriteProducts = originalProducts.filter(
        (product) => state.favorites.has(product.id),
      );
      favoritesEmpty.textContent = favoriteProducts.length === 0
        ? '아직 찜한 상품이 없습니다.'
        : '';
      favoritesList.replaceChildren(...favoriteProducts.map((product) => (
        createProductCard(product, () => {
          requestAddToCart(product);
        }, true, () => toggleFavorite(product.id))
      )));
    }

    function toggleFavorite(productId) {
      state.favorites = toggleFavoriteId(state.favorites, productId);
      renderFavorites();
      renderProducts(filterProducts(originalProducts, searchInput.value));
    }

    function renderSearchResults() {
      const filteredProducts = filterProducts(originalProducts, searchInput.value);
      renderProducts(filteredProducts);

      if (filteredProducts.length === 0) {
        message.textContent = searchInput.value.trim()
          ? '검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.'
          : '등록된 상품이 없습니다.';
        return;
      }

      message.textContent = '';
    }

    searchInput.addEventListener('input', renderSearchResults);
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      renderSearchResults();
    });

    renderCart();
    renderPopularProducts();
    if (
      popularProducts.length > 1
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      window.setInterval(() => {
        if (
          !document.hidden
          && !popularSection.matches(':hover')
          && !popularSection.contains(document.activeElement)
        ) {
          showPopularProduct(popularIndex + 1);
        }
      }, 2000);
    }
    renderFavorites();

    if (originalProducts.length === 0) {
      message.textContent = restoredCart.warning || '등록된 상품이 없습니다.';
      renderProducts(originalProducts);
      return;
    }

    message.textContent = restoredCart.warning || '';
    renderProducts(originalProducts);
  } catch (error) {
    console.error('상품 목록을 불러오는 중 오류가 발생했습니다.', error);
    message.textContent = '상품 데이터를 불러오지 못했습니다.';
    count.textContent = '상품 0개';
    productList.replaceChildren();
  }
}

initializeAuth();
loadProducts();
