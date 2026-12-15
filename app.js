import { filterProducts } from './search.js';

const productList = document.querySelector('#products');
const message = document.querySelector('#message');
const searchInput = document.querySelector('#search');
const resetButton = document.querySelector('#reset');
const productImages = {
  P01: './images/mug.png',
  P02: './images/pouch.png',
  P03: './images/note.png',
};

function createProductCard(product) {
  const card = document.createElement('li');
  card.className = 'product-card';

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

  const id = document.createElement('p');
  id.className = 'product-id';
  id.textContent = product.id;
  titleGroup.append(name, id);

  const price = document.createElement('p');
  price.className = 'product-price';
  price.textContent = `${product.price.toLocaleString('ko-KR')}원`;

  const addButton = document.createElement('button');
  addButton.className = 'product-add-button';
  addButton.type = 'button';
  addButton.textContent = `${product.name} 담기`;

  details.append(titleGroup, price, addButton);
  card.append(artwork, details);
  return card;
}

async function loadProducts() {
  try {
    const response = await fetch('./products.json');
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      productList.replaceChildren();
      return;
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      message.textContent = '상품 데이터 형식이 올바르지 않습니다.';
      productList.replaceChildren();
      return;
    }

    const originalProducts = products.filter(
      (product) => Number.isInteger(product?.price) && product.price >= 0,
    );

    function renderProducts(productsToRender) {
      productList.replaceChildren(...productsToRender.map(createProductCard));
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
    resetButton.addEventListener('click', () => {
      searchInput.value = '';
      message.textContent = '';
      renderProducts(originalProducts);
    });

    if (originalProducts.length === 0) {
      message.textContent = '등록된 상품이 없습니다.';
      productList.replaceChildren();
      return;
    }

    message.textContent = '';
    renderProducts(originalProducts);
  } catch (error) {
    console.error('상품 목록을 불러오는 중 오류가 발생했습니다.', error);
    message.textContent = '상품 데이터를 불러오지 못했습니다.';
    productList.replaceChildren();
  }
}

loadProducts();
