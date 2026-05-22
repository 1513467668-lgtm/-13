// Three.js 3D模型检视器 - 球形轨道控制
// 使用CDN引入，无需模块导入

// 配置参数
const CONFIG = {
    modelPath: './models/product.glb',
    minDistance: 2,
    maxDistance: 10,
    defaultDistance: 5
};

// 全局变量
let scene, camera, renderer, model;
let isDragging = false;
let isPanning = false;
let previousMousePosition = { x: 0, y: 0 };
let theta = 0;  // 水平角度（绕Y轴）
let phi = 0;    // 垂直角度（绕X轴）
let cameraDistance = CONFIG.defaultDistance;
let panOffset = { x: 0, y: 0 };  // 平移偏移量
let modelCenter = new THREE.Vector3(0, 0, 0);  // 模型中心位置

// 初始化场景
function init() {
    // 创建场景
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0f);

    // 创建相机
    camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );

    // 创建渲染器
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.cursor = 'grab';
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    // 添加灯光
    addLights();

    // 加载模型
    loadModel();

    // 添加事件监听
    addEventListeners();

    // 更新相机位置
    updateCameraPosition();

    // 开始动画循环
    animate();
}

// 添加灯光
function addLights() {
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 4.8);
    directionalLight.position.set(5, 5, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    const fillLight1 = new THREE.DirectionalLight(0x00d4ff, 1.2);
    fillLight1.position.set(-3, -2, -3);
    scene.add(fillLight1);

    const fillLight2 = new THREE.DirectionalLight(0x7b2cbf, 0.8);
    fillLight2.position.set(3, -2, -3);
    scene.add(fillLight2);

    const bottomLight = new THREE.DirectionalLight(0xffffff, 0.6);
    bottomLight.position.set(0, -5, 0);
    scene.add(bottomLight);
}

// 加载GLB模型
function loadModel() {
    const loader = new GLTFLoader();
    
    loader.load(
        CONFIG.modelPath,
        function (gltf) {
            model = gltf.scene;
            
            // 计算模型边界框和中心
            const box = new THREE.Box3().setFromObject(model);
            box.getCenter(modelCenter);
            
            // 移动模型使其中心对齐原点
            model.position.sub(modelCenter);
            
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            
            if (maxDim > 0) {
                const scale = 3 / maxDim;
                model.scale.set(scale, scale, scale);
            }
            
            model.traverse(function (child) {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    child.material.flatShading = false;
                    child.material.needsUpdate = true;
                }
            });
            
            scene.add(model);
            console.log('模型加载成功:', CONFIG.modelPath);
            console.log('模型中心位置:', modelCenter);
            
            // 加载完成后更新相机位置
            updateCameraPosition();
        },
        function (xhr) {
            console.log('模型加载进度:', (xhr.loaded / xhr.total * 100) + '%');
        },
        function (error) {
            console.warn('模型加载失败，使用默认几何体:', error);
            createDefaultModel();
        }
    );
}

// 创建默认几何体
function createDefaultModel() {
    const group = new THREE.Group();
    
    const mainGeometry = new THREE.SphereGeometry(0.8, 32, 32);
    const mainMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a1a2e,
        metalness: 0.8,
        roughness: 0.2
    });
    const sphere = new THREE.Mesh(mainGeometry, mainMaterial);
    sphere.castShadow = true;
    sphere.receiveShadow = true;
    group.add(sphere);
    
    model = group;
    modelCenter.set(0, 0, 0);  // 默认模型中心在原点
    scene.add(model);
}

// 添加事件监听
function addEventListeners() {
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('mouseleave', onMouseUp);
    renderer.domElement.addEventListener('wheel', onWheel);
    window.addEventListener('resize', onWindowResize);
}

// 鼠标按下
function onMouseDown(event) {
    // 阻止右键菜单
    if (event.button === 2) {
        event.preventDefault();
    }
    
    // 左键：旋转
    if (event.button === 0) {
        isDragging = true;
        renderer.domElement.style.cursor = 'grabbing';
    }
    // 中键：平移
    else if (event.button === 1) {
        isPanning = true;
        renderer.domElement.style.cursor = 'crosshair';
    }
    
    previousMousePosition = {
        x: event.clientX,
        y: event.clientY
    };
}

// 鼠标移动
function onMouseMove(event) {
    const deltaMove = {
        x: event.clientX - previousMousePosition.x,
        y: event.clientY - previousMousePosition.y
    };
    
    // 左键：旋转模型视角
    if (isDragging && !isPanning) {
        // 左右移动 -> 绕Y轴旋转（theta）- 反向旋转
        theta -= deltaMove.x * 0.01;
        
        // 上下移动 -> 绕X轴旋转（phi）
        phi += deltaMove.y * 0.01;
        
        // 限制垂直角度范围（-85° 到 85°）
        phi = Math.max(-Math.PI * 0.47, Math.min(Math.PI * 0.47, phi));
        
        updateCameraPosition();
    }
    // 中键：平移
    else if (isPanning && !isDragging) {
        const panSpeed = 0.005 * cameraDistance;
        
        // 计算平移向量
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        
        camera.getWorldDirection(right);
        right.cross(camera.up).normalize();
        up.copy(camera.up).normalize();
        
        // 更新平移偏移（相对于模型中心）
        panOffset.x -= deltaMove.x * panSpeed;
        panOffset.y += deltaMove.y * panSpeed;
        
        updateCameraPosition();
    }
    
    previousMousePosition = {
        x: event.clientX,
        y: event.clientY
    };
}

// 更新相机位置（球形坐标 + 平移，始终围绕模型中心）
function updateCameraPosition() {
    // 基础球形坐标（围绕原点）
    const baseX = cameraDistance * Math.sin(theta) * Math.cos(phi);
    const baseY = cameraDistance * Math.sin(phi);
    const baseZ = cameraDistance * Math.cos(theta) * Math.cos(phi);
    
    // 计算右侧向量用于水平平移
    const right = new THREE.Vector3(1, 0, 0);
    const lookAt = new THREE.Vector3(-baseX, -baseY, -baseZ).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    right.crossVectors(up, lookAt).normalize();
    
    // 计算最终目标点（模型中心 + 平移偏移）
    const targetX = modelCenter.x + panOffset.x;
    const targetY = modelCenter.y + panOffset.y;
    const targetZ = modelCenter.z;
    
    // 计算最终相机位置（基础位置 + 平移偏移）
    const finalX = targetX + baseX + right.x * panOffset.x;
    const finalY = targetY + baseY + up.y * panOffset.y;
    const finalZ = targetZ + baseZ + right.z * panOffset.x;
    
    camera.position.set(finalX, finalY, finalZ);
    camera.lookAt(targetX, targetY, targetZ);
}

// 鼠标松开
function onMouseUp() {
    isDragging = false;
    isPanning = false;
    renderer.domElement.style.cursor = 'grab';
}

// 滚轮缩放 - 反向操作
function onWheel(event) {
    event.preventDefault();
    cameraDistance += event.deltaY * 0.01;
    cameraDistance = Math.max(CONFIG.minDistance, Math.min(CONFIG.maxDistance, cameraDistance));
    updateCameraPosition();
}

// 重置视角
function resetCamera() {
    theta = 0;
    phi = 0;
    cameraDistance = CONFIG.defaultDistance;
    panOffset = { x: 0, y: 0 };
    updateCameraPosition();
}

// 返回上一页
function goBack() {
    window.location.href = 'content.html';
}

// 窗口大小调整
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// 动画循环
function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);

// 导出全局函数
window.resetCamera = resetCamera;
window.goBack = goBack;
