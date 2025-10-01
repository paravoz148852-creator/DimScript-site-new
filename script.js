const vars = {};
const elementsByName = {};
const images = {};
const videos = {};
const timers = {};
const signals = {};
const keyHandlers = {};
const particles = [];
let ifStack = [];
let loopStack = [];
let signalStack = [];
let fingerMoveStack = [];
let lastMousePosition = { x: 0, y: 0 };
let touchElements = {};
let lastTouchPosition = { x: 0, y: 0 };

// Обработчики клавиатуры
document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (keyHandlers[key]) {
    keyHandlers[key].forEach(command => {
      runSingleCommand(command, document.getElementById('output'));
    });
  }
});

document.addEventListener('mousemove', (e) => {
  lastMousePosition = { x: e.clientX, y: e.clientY };
  
  for (const fingerMove of fingerMoveStack) {
    const element = elementsByName[fingerMove.target];
    if (!element) continue;
    
    const rect = element.getBoundingClientRect();
    const elementCenter = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
    
    const distance = Math.sqrt(
      Math.pow(lastMousePosition.x - elementCenter.x, 2) + 
      Math.pow(lastMousePosition.y - elementCenter.y, 2)
    );
    
    fingerMove.isMoving = distance > fingerMove.lastDistance;
    fingerMove.lastDistance = distance;
  }
});

document.addEventListener('touchstart', handleTouch);
document.addEventListener('touchmove', handleTouch);
document.addEventListener('touchend', handleTouchEnd);

function handleTouch(e) {
  e.preventDefault();
  if (e.touches.length > 0) {
    const touch = e.touches[0];
    lastTouchPosition = { x: touch.clientX, y: touch.clientY };
    
    for (const elementName in touchElements) {
      const element = elementsByName[elementName];
      if (element) {
        const rect = element.getBoundingClientRect();
        const isTouching = (
          lastTouchPosition.x >= rect.left &&
          lastTouchPosition.x <= rect.right &&
          lastTouchPosition.y >= rect.top &&
          lastTouchPosition.y <= rect.bottom
        );
        
        if (isTouching && !touchElements[elementName].isTouching) {
          touchElements[elementName].isTouching = true;
          touchElements[elementName].startIndex = touchElements[elementName].currentIndex;
        } else if (!isTouching && touchElements[elementName].isTouching) {
          touchElements[elementName].isTouching = false;
        }
      }
    }
  }
}

function handleTouchEnd(e) {
  for (const elementName in touchElements) {
    touchElements[elementName].isTouching = false;
  }
}

function resolveVars(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/\$[a-zA-Z_]\w*/g, match => {
    const name = match.slice(1);
    return vars[name] ?? match;
  }) || "";
}

function evaluateExpression(expr) {
  try {
    expr = resolveVars(expr);
    expr = expr.replace(/\b(and)\b/gi, '&&')
               .replace(/\b(or)\b/gi, '||')
               .replace(/\b(not)\b/gi, '!');
    expr = expr.replace(/(\w+)\s*==\s*"([^"]*)"/g, '$1 === "$2"')
               .replace(/(\w+)\s*!=\s*"([^"]*)"/g, '$1 !== "$2"');
    return new Function(`return ${expr}`)();
  } catch (e) {
    console.error("Ошибка вычисления выражения:", expr, e);
    return false;
  }
}

function showImageManager() {
  document.getElementById('imageManager').style.display = 'block';
  updateImageGallery();
}

function hideImageManager() {
  document.getElementById('imageManager').style.display = 'none';
}

function updateImageGallery() {
  const gallery = document.getElementById('imageGallery');
  gallery.innerHTML = '';
  
  // Показываем картинки
  Object.keys(images).forEach(name => {
    const container = document.createElement('div');
    container.className = 'image-container';
    
    const img = document.createElement('img');
    img.src = images[name];
    img.className = 'image-thumbnail';
    img.title = name;
    img.onclick = () => selectImage(name);
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'image-delete-btn';
    deleteBtn.innerHTML = '×';
    deleteBtn.onclick = (e) => {
      e.stopPropagation();
      delete images[name];
      updateImageGallery();
    };
    
    const nameLabel = document.createElement('div');
    nameLabel.textContent = name;
    nameLabel.style.color = '#00ff88';
    nameLabel.style.textAlign = 'center';
    
    container.appendChild(img);
    container.appendChild(deleteBtn);
    container.appendChild(nameLabel);
    gallery.appendChild(container);
  });
  
  // Показываем видео
  Object.keys(videos).forEach(name => {
    const container = document.createElement('div');
    container.className = 'image-container';
    
    const video = document.createElement('video');
    video.src = videos[name];
    video.className = 'video-thumbnail';
    video.title = name;
    video.controls = true;
    video.onclick = () => selectVideo(name);
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'image-delete-btn';
    deleteBtn.innerHTML = '×';
    deleteBtn.onclick = (e) => {
      e.stopPropagation();
      delete videos[name];
      updateImageGallery();
    };
    
    const nameLabel = document.createElement('div');
    nameLabel.textContent = name + ' (видео)';
    nameLabel.style.color = '#00ccff';
    nameLabel.style.textAlign = 'center';
    
    container.appendChild(video);
    container.appendChild(deleteBtn);
    container.appendChild(nameLabel);
    gallery.appendChild(container);
  });
}

function selectImage(name) {
  hideImageManager();
  document.getElementById('code').value += `\nimage "${name}" 0 0`;
}

function selectVideo(name) {
  hideImageManager();
  document.getElementById('code').value += `\nvideo "${name}" 0 0`;
}

// Обновляем загрузчик для поддержки видео
document.getElementById('imageUpload').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    const name = prompt('Введите имя для файла:', file.name.split('.')[0]);
    if (name) {
      if (file.type.startsWith('video/')) {
        videos[name] = e.target.result;
      } else {
        images[name] = e.target.result;
      }
      updateImageGallery();
    }
  };
  
  if (file.type.startsWith('video/')) {
    reader.readAsDataURL(file);
  } else {
    reader.readAsDataURL(file);
  }
  e.target.value = '';
});

function exportProject() {
  const project = {
    code: document.getElementById('code').value,
    images: images,
    videos: videos
  };
  
  const data = JSON.stringify(project);
  const blob = new Blob([data], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `dimscript_project_${new Date().toISOString().slice(0, 10)}.dimscript`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

document.getElementById('fileInput').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const project = JSON.parse(e.target.result);
      
      document.getElementById('code').value = '';
      for (const key in images) {
        delete images[key];
      }
      for (const key in videos) {
        delete videos[key];
      }
      
      document.getElementById('code').value = project.code;
      for (const key in project.images) {
        images[key] = project.images[key];
      }
      for (const key in project.videos) {
        videos[key] = project.videos[key];
      }
      
      alert('Проект успешно загружен!');
    } catch (error) {
      alert('Ошибка при загрузке проекта: ' + error.message);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// Система частиц
function createParticle(x, y, color, size, life, velocityX, velocityY) {
  const particle = document.createElement('div');
  particle.className = 'dimscript-particle';
  particle.style.left = x + 'px';
  particle.style.top = y + 'px';
  particle.style.width = size + 'px';
  particle.style.height = size + 'px';
  particle.style.backgroundColor = color;
  particle.style.opacity = '1';
  
  const output = document.getElementById('output');
  output.appendChild(particle);
  
  particles.push({
    element: particle,
    x: x,
    y: y,
    velocityX: velocityX,
    velocityY: velocityY,
    life: life,
    maxLife: life
  });
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    
    particle.x += particle.velocityX;
    particle.y += particle.velocityY;
    particle.life--;
    
    particle.element.style.left = particle.x + 'px';
    particle.element.style.top = particle.y + 'px';
    particle.element.style.opacity = (particle.life / particle.maxLife).toString();
    
    if (particle.life <= 0) {
      particle.element.remove();
      particles.splice(i, 1);
    }
  }
}

// Запускаем обновление частиц
setInterval(updateParticles, 16);

async function runCode() {
  document.getElementById("editor").style.display = "none";
  document.getElementById("backBtn").style.display = "inline-block";
  const code = document.getElementById("code").value.trim().split("\n");
  const output = document.getElementById("output");
  output.innerHTML = "";

  // Очищаем частицы
  particles.forEach(p => p.element.remove());
  particles.length = 0;
  
  // Очищаем обработчики клавиш
  for (const key in keyHandlers) {
    delete keyHandlers[key];
  }

  for (const id in timers) {
    clearTimeout(timers[id]);
    delete timers[id];
  }

  let i = 0;
  loopStack = [];
  ifStack = [];
  signalStack = [];
  fingerMoveStack = [];
  
  while (i < code.length) {
    let line = code[i].trim();
    if (line === "" || line.startsWith("//")) {
      i++;
      continue;
    }

    const parts = line.split(" ");
    const cmd = parts[0];
    const args = parts.slice(1);
    const rest = args.join(" ");

    if (ifStack.length > 0 && ifStack[ifStack.length - 1].skip) {
      if (cmd === "else" && ifStack[ifStack.length - 1].hasElse === false) {
        ifStack[ifStack.length - 1].skip = false;
        ifStack[ifStack.length - 1].hasElse = true;
      } 
      else if (cmd === "endif") {
        ifStack.pop();
      }
      i++;
      continue;
    }

    if (cmd === "signal") {
      const signalName = resolveVars(args[0]);
      signals[signalName] = true;
      
      if (signalStack.length > 0 && signalStack[signalStack.length - 1].name === signalName) {
        signalStack[signalStack.length - 1].received = true;
      }
      i++;
      continue;
    }

    if (cmd === "signal2") {
      const signalName = resolveVars(args[0]);
      signalStack.push({
        name: signalName,
        received: signals[signalName] || false,
        startIndex: i
      });
      
      if (!signals[signalName]) {
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (cmd === "end") {
      if (signalStack.length > 0 && signalStack[signalStack.length - 1].received) {
        signalStack.pop();
        i++;
        continue;
      }
      
      if (fingerMoveStack.length > 0) {
        const fingerMove = fingerMoveStack[fingerMoveStack.length - 1];
        if (fingerMove.isMoving) {
          i = fingerMove.startIndex;
        } else {
          fingerMoveStack.pop();
        }
        continue;
      }
      
      if (loopStack.length > 0) {
        const loop = loopStack[loopStack.length - 1];
        
        if (loop.type === "for") {
          vars[loop.counterVar] = vars[loop.counterVar] + 1;
          
          if (vars[loop.counterVar] <= loop.endValue) {
            i = loop.startIndex;
          } else {
            loopStack.pop();
          }
          continue;
        }
        else if (loop.type === "forever") {
          i = loop.startIndex;
          continue;
        }
        else if (loop.type === "while") {
          const condition = evaluateExpression(loop.condition);
          if (condition) {
            i = loop.startIndex;
          } else {
            loopStack.pop();
          }
          continue;
        }
      }
      
      output.innerHTML += `<div>❗ Ошибка: нет открытого цикла или сигнала для команды 'end'</div>`;
      i++;
      continue;
    }

    if (cmd === "if") {
      const condition = evaluateExpression(rest);
      ifStack.push({
        condition: condition,
        skip: !condition,
        hasElse: false
      });
      i++;
      continue;
    }

    if (cmd === "else") {
      if (ifStack.length === 0) {
        output.innerHTML += `<div>❗ Ошибка: 'else' без соответствующего 'if'</div>`;
        i++;
        continue;
      }
      ifStack[ifStack.length - 1].skip = ifStack[ifStack.length - 1].condition;
      ifStack[ifStack.length - 1].hasElse = true;
      i++;
      continue;
    }

    if (cmd === "endif") {
      if (ifStack.length === 0) {
        output.innerHTML += `<div>❗ Ошибка: 'endif' без соответствующего 'if'</div>`;
        i++;
        continue;
      }
      ifStack.pop();
      i++;
      continue;
    }

    if (cmd === "for") {
      if (args.length < 4) {
        output.innerHTML += `<div>❗ Ошибка: синтаксис команды for неправильный (нужно: for имя_переменной от до)</div>`;
        i++;
        continue;
      }
      
      const counterVar = resolveVars(args[0]);
      const startValue = parseInt(resolveVars(args[1]));
      const endValue = parseInt(resolveVars(args[2]));
      
      vars[counterVar] = startValue;
      
      loopStack.push({
        type: "for",
        counterVar: counterVar,
        startValue: startValue,
        endValue: endValue,
        startIndex: i
      });
      i++;
      continue;
    }

    if (cmd === "forever") {
      loopStack.push({
        type: "forever",
        startIndex: i
      });
      i++;
      continue;
    }

    if (cmd === "while") {
      const condition = evaluateExpression(rest);
      if (condition) {
        loopStack.push({
          type: "while",
          startIndex: i,
          condition: rest
        });
      } else {
        let depth = 1;
        while (i < code.length && depth > 0) {
          i++;
          const nextCmd = code[i]?.trim().split(" ")[0];
          if (nextCmd === "while" || nextCmd === "for" || nextCmd === "forever" || nextCmd === "signal2") depth++;
          if (nextCmd === "end") depth--;
        }
      }
      i++;
      continue;
    }

    if (cmd === "while" && args[0] === "finger" && args[1] === "moving") {
      const target = resolveVars(args[2]);
      const element = elementsByName[target];
      
      if (!element) {
        output.innerHTML += `<div>❗ Элемент '${target}' не найден</div>`;
        i++;
        continue;
      }
      
      const rect = element.getBoundingClientRect();
      const elementCenter = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
      
      const distance = Math.sqrt(
        Math.pow(lastMousePosition.x - elementCenter.x, 2) + 
        Math.pow(lastMousePosition.y - elementCenter.y, 2)
      );
      
      fingerMoveStack.push({
        target: target,
        startIndex: i,
        lastDistance: distance,
        isMoving: false
      });
      
      i++;
      continue;
    }

    try {
      switch (cmd) {
        case "print":
          output.innerHTML += `<div>> ${resolveVars(rest)}</div>`;
          break;

        case "set":
          const [varName, eq, ...valueParts] = args;
          if (eq === "=") {
            const value = valueParts.join(" ");
            vars[varName] = evaluateExpression(value);
          }
          break;

        case "math":
          if (args.length < 4) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды math неправильный (нужно: math имя = выражение)</div>`;
            break;
          }
          const [mathVar, mathEq, ...mathExpr] = args;
          if (mathEq === "=") {
            vars[mathVar] = evaluateExpression(mathExpr.join(" "));
          }
          break;

        case "wait":
          const ms = parseInt(resolveVars(args[0]));
          await new Promise(res => setTimeout(res, ms));
          break;

        case "alert":
          alert(resolveVars(rest));
          break;

        case "draw":
          const color = resolveVars(args[0] || "#00ff88");
          const canvas = document.createElement("canvas");
          canvas.width = 200;
          canvas.height = 100;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = color;
          ctx.fillRect(20, 20, 160, 60);
          output.appendChild(canvas);
          break;

        case "sound":
          const soundUrl = resolveVars(args[0]);
          const audio = new Audio(soundUrl);
          await audio.play();
          break;

        case "button":
          if (args.length < 4) {
            output.innerHTML += `<div>❗ Ошибка: неправильный синтаксис кнопки</div>`;
            break;
          }
          const x = parseInt(args[0]);
          const y = parseInt(args[1]);
          const btnText = resolveVars(args[2].replace(/_/g, " "));
          let action = args.slice(3).join(" ");
          
          const commands = action.split(',').map(cmd => cmd.trim());
          
          const button = document.createElement("button");
          button.className = "custom-btn";
          button.innerText = btnText;
          button.style.left = x + "px";
          button.style.top = y + "px";
          button.onclick = () => {
            for (const cmd of commands) {
              runSingleCommand(cmd, output);
            }
          };
          output.appendChild(button);

          elementsByName[btnText] = button;
          break;

        case "size":
          if (args.length < 3) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды size неправильный (нужно: size имя_элемента ширина высота)</div>`;
            break;
          }
          const sizeTarget = resolveVars(args[0].replace(/_/g, " "));
          const width = resolveVars(args[1]);
          const height = resolveVars(args[2]);
          const sizeElement = elementsByName[sizeTarget];
          
          if (!sizeElement) {
            output.innerHTML += `<div>❗ Элемент '${sizeTarget}' не найден</div>`;
            break;
          }
          
          sizeElement.style.width = width + (isNaN(width) ? "" : "px");
          sizeElement.style.height = height + (isNaN(height) ? "" : "px");
          break;

        case "onkey":
          if (args.length < 2) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды onkey неправильный (нужно: onkey клавиша команда)</div>`;
            break;
          }
          const key = resolveVars(args[0]).toLowerCase();
          const keyCommand = args.slice(1).join(" ");
          
          if (!keyHandlers[key]) {
            keyHandlers[key] = [];
          }
          keyHandlers[key].push(keyCommand);
          break;

        case "particles":
          if (args.length < 5) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды particles неправильный (нужно: particles x y количество цвет размер)</div>`;
            break;
          }
          const partX = parseInt(resolveVars(args[0]));
          const partY = parseInt(resolveVars(args[1]));
          const count = parseInt(resolveVars(args[2]));
          const partColor = resolveVars(args[3]);
          const partSize = parseInt(resolveVars(args[4]));
          
          for (let j = 0; j < count; j++) {
            const velocityX = (Math.random() - 0.5) * 10;
            const velocityY = (Math.random() - 0.5) * 10;
            const life = 30 + Math.random() * 50;
            createParticle(partX, partY, partColor, partSize, life, velocityX, velocityY);
          }
          break;

        case "video":
          if (args.length < 3) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды video неправильный (нужно: video имя_видео x y)</div>`;
            break;
          }
          const videoName = resolveVars(args[0]);
          const videoX = parseInt(resolveVars(args[1]));
          const videoY = parseInt(resolveVars(args[2]));
          
          if (!videos[videoName]) {
            output.innerHTML += `<div>❗ Видео '${videoName}' не найдено</div>`;
            break;
          }
          
          const videoElement = document.createElement('video');
          videoElement.src = videos[videoName];
          videoElement.style.position = 'absolute';
          videoElement.style.left = videoX + 'px';
          videoElement.style.top = videoY + 'px';
          videoElement.className = 'dimscript-video';
          videoElement.controls = true;
          videoElement.autoplay = true;
          videoElement.loop = true;
          videoElement.dataset.name = videoName;
          output.appendChild(videoElement);
          
          elementsByName[videoName] = videoElement;
          break;

        case "x":
        case "y":
          if (args.length < 2) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды ${cmd} неправильный</div>`;
            break;
          }
          const targetName = resolveVars(args[0].replace(/_/g, " "));
          const delta = parseInt(resolveVars(args[1]));
          const el = elementsByName[targetName];
          if (!el) {
            output.innerHTML += `<div>❗ Элемент '${targetName}' не найден</div>`;
            break;
          }
          const current = parseInt(el.style[cmd === "x" ? "left" : "top"]) || 0;
          el.style[cmd === "x" ? "left" : "top"] = (current + delta) + "px";
          break;

        case "xy":
          if (args.length < 3) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды xy неправильный (нужно: xy имя_кнопки deltaX deltaY)</div>`;
            break;
          }
          const targetNameXY = resolveVars(args[0].replace(/_/g, " "));
          const deltaX = parseInt(resolveVars(args[1]));
          const deltaY = parseInt(resolveVars(args[2]));
          const elXY = elementsByName[targetNameXY];
          if (!elXY) {
            output.innerHTML += `<div>❗ Элемент '${targetNameXY}' не найден</div>`;
            break;
          }
          const currentX = parseInt(elXY.style.left) || 0;
          const currentY = parseInt(elXY.style.top) || 0;
          elXY.style.left = (currentX + deltaX) + "px";
          elXY.style.top = (currentY + deltaY) + "px";
          break;

        case "rotate":
          if (args.length < 2) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды rotate неправильный (нужно: rotate имя_элемента градусы)</div>`;
            break;
          }
          const rotateTarget = resolveVars(args[0].replace(/_/g, " "));
          const degrees = parseInt(resolveVars(args[1]));
          const rotateEl = elementsByName[rotateTarget];
          if (!rotateEl) {
            output.innerHTML += `<div>❗ Элемент '${rotateTarget}' не найден</div>`;
            break;
          }
          rotateEl.style.transform = `rotate(${degrees}deg)`;
          break;

        case "image":
          if (args.length < 3) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды image неправильный (нужно: image имя_картинки x y)</div>`;
            break;
          }
          const imgName = resolveVars(args[0]);
          const imgX = parseInt(resolveVars(args[1]));
          const imgY = parseInt(resolveVars(args[2]));
          
          if (!images[imgName]) {
            output.innerHTML += `<div>❗ Картинка '${imgName}' не найдена</div>`;
            break;
          }
          
          const imgElement = document.createElement('img');
          imgElement.src = images[imgName];
          imgElement.style.position = 'absolute';
          imgElement.style.left = imgX + 'px';
          imgElement.style.top = imgY + 'px';
          imgElement.className = 'dimscript-image';
          imgElement.dataset.name = imgName;
          output.appendChild(imgElement);
          
          elementsByName[imgName] = imgElement;
          break;

        case "color":
          if (args.length < 2) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды color неправильный (нужно: color имя_элемента hex_цвета)</div>`;
            break;
          }
          const colorTargetName = resolveVars(args[0].replace(/_/g, " "));
          const hexColor = resolveVars(args[1]);
          const colorEl = elementsByName[colorTargetName];
          if (!colorEl) {
            output.innerHTML += `<div>❗ Элемент '${colorTargetName}' не найден</div>`;
            break;
          }
          if (!hexColor.startsWith('#')) {
            output.innerHTML += `<div>❗ Цвет должен быть в формате HEX (например, #ff0000)</div>`;
            break;
          }
          colorEl.style.backgroundColor = hexColor;
          break;

        case "text":
          if (args.length < 4) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды text неправильный (нужно: text x y "текст")</div>`;
            break;
          }
          const textX = parseInt(resolveVars(args[0]));
          const textY = parseInt(resolveVars(args[1]));
          const textContent = resolveVars(args.slice(2).join(" ").replace(/"/g, ""));
          
          const textElement = document.createElement('div');
          textElement.className = 'dimscript-text';
          textElement.textContent = textContent;
          textElement.style.left = textX + 'px';
          textElement.style.top = textY + 'px';
          output.appendChild(textElement);
          break;

        case "nail":
          if (args.length < 2) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды nail неправильный (нужно: nail x y)</div>`;
            break;
          }
          const nailX = parseInt(resolveVars(args[0]));
          const nailY = parseInt(resolveVars(args[1]));
          
          const nailElement = document.createElement('div');
          nailElement.className = 'dimscript-nail';
          nailElement.style.left = nailX + 'px';
          nailElement.style.top = nailY + 'px';
          output.appendChild(nailElement);
          break;

        case "circle":
          if (args.length < 4) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды circle неправильный (нужно: circle x y радиус)</div>`;
            break;
          }
          const circleX = parseInt(resolveVars(args[0]));
          const circleY = parseInt(resolveVars(args[1]));
          const circleRadius = parseInt(resolveVars(args[2]));
          
          const circleElement = document.createElement('div');
          circleElement.className = 'dimscript-circle';
          circleElement.style.left = (circleX - circleRadius) + 'px';
          circleElement.style.top = (circleY - circleRadius) + 'px';
          circleElement.style.width = (circleRadius * 2) + 'px';
          circleElement.style.height = (circleRadius * 2) + 'px';
          circleElement.style.backgroundColor = '#00ff88';
          output.appendChild(circleElement);
          break;

        case "rect":
          if (args.length < 5) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды rect неправильный (нужно: rect x y ширина высота)</div>`;
            break;
          }
          const rectX = parseInt(resolveVars(args[0]));
          const rectY = parseInt(resolveVars(args[1]));
          const rectWidth = parseInt(resolveVars(args[2]));
          const rectHeight = parseInt(resolveVars(args[3]));
          
          const rectElement = document.createElement('div');
          rectElement.className = 'dimscript-rect';
          rectElement.style.left = rectX + 'px';
          rectElement.style.top = rectY + 'px';
          rectElement.style.width = rectWidth + 'px';
          rectElement.style.height = rectHeight + 'px';
          rectElement.style.backgroundColor = '#00ff88';
          output.appendChild(rectElement);
          break;

        case "line":
          if (args.length < 5) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды line неправильный (нужно: line x1 y1 x2 y2)</div>`;
            break;
          }
          const x1 = parseInt(resolveVars(args[0]));
          const y1 = parseInt(resolveVars(args[1]));
          const x2 = parseInt(resolveVars(args[2]));
          const y2 = parseInt(resolveVars(args[3]));
          
          const length = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
          const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
          
          const lineElement = document.createElement('div');
          lineElement.className = 'dimscript-line';
          lineElement.style.left = x1 + 'px';
          lineElement.style.top = y1 + 'px';
          lineElement.style.width = length + 'px';
          lineElement.style.height = '2px';
          lineElement.style.backgroundColor = '#00ff88';
          lineElement.style.transform = `rotate(${angle}deg)`;
          output.appendChild(lineElement);
          break;

        case "touch":
          if (args.length < 2) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды touch неправильный (нужно: touch имя_элемента команда)</div>`;
            break;
          }
          const touchTarget = resolveVars(args[0].replace(/_/g, " "));
          const touchCommand = args.slice(1).join(" ");
          
          touchElements[touchTarget] = {
            command: touchCommand,
            isTouching: false,
            currentIndex: i
          };
          break;

        case "delete":
          if (args.length < 1) {
            output.innerHTML += `<div>❗ Ошибка: синтаксис команды delete неправильный (нужно: delete имя_элемента)</div>`;
            break;
          }
          const deleteTarget = resolveVars(args[0].replace(/_/g, " "));
          const elementToDelete = elementsByName[deleteTarget];
          if (elementToDelete) {
            elementToDelete.remove();
            delete elementsByName[deleteTarget];
            delete touchElements[deleteTarget];
          } else {
            output.innerHTML += `<div>❗ Элемент '${deleteTarget}' не найден</div>`;
          }
          break;

        default:
          output.innerHTML += `<div>❗ Неизвестная команда: ${cmd}</div>`;
      }
    } catch (error) {
      output.innerHTML += `<div>❗ Ошибка выполнения команды '${cmd}': ${error.message}</div>`;
    }

    i++;
  }
}

function runSingleCommand(command, output) {
  const parts = command.trim().split(" ");
  const cmd = parts[0];
  const args = parts.slice(1);
  const rest = args.join(" ");

  switch (cmd) {
    case "print":
      output.innerHTML += `<div>> ${resolveVars(rest)}</div>`;
      break;

    case "set":
      const [varName, eq, ...valueParts] = args;
      if (eq === "=") {
        const value = valueParts.join(" ");
        vars[varName] = evaluateExpression(value);
      }
      break;

    case "alert":
      alert(resolveVars(rest));
      break;

    case "signal":
      const signalName = resolveVars(args[0]);
      signals[signalName] = true;
      break;

    case "delete":
      const deleteTarget = resolveVars(args[0].replace(/_/g, " "));
      const elementToDelete = elementsByName[deleteTarget];
      if (elementToDelete) {
        elementToDelete.remove();
        delete elementsByName[deleteTarget];
        delete touchElements[deleteTarget];
      } else {
        output.innerHTML += `<div>❗ Элемент '${deleteTarget}' не найден</div>`;
      }
      break;

    default:
      output.innerHTML += `<div>❗ Неизвестная команда: ${cmd}</div>`;
  }
}

function goBack() {
  document.getElementById("editor").style.display = "block";
  document.getElementById("backBtn").style.display = "none";
  document.getElementById("output").innerHTML = "";
  
  // Очищаем частицы
  particles.forEach(p => p.element.remove());
  particles.length = 0;
  
  // Очищаем обработчики клавиш
  for (const key in keyHandlers) {
    delete keyHandlers[key];
  }
  
  for (const id in timers) {
    clearTimeout(timers[id]);
    delete timers[id];
  }
}