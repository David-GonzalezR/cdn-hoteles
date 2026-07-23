import {
    db,
    collection,
    addDoc,
    serverTimestamp,
    getDocs,
    query,
    where,
    orderBy
} from "./js/firebase.js";

console.log(db);
console.log("Firestore:", db);

(function () {
  /* ========================================= */
  /* [CUSTOM: DATOS DEL CONTACTO (VCard)]      */
  /* ========================================= */
  const contact = {
    firstName: "Grand Elegance",               
    lastName: "Hotel",                      
    fullName: "Hotel Grand Elegance",             
    org: "Grand Elegance Resort",               
    title: "Recepción y Reservas", 
    phone: "+573001234567",                    
    
    email: "reservas@hotelelegance.com",       
    
    website: window.location.origin + "/", 
    address: "Zona Hotelera, Cartagena, Colombia", 
  };

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function buildVCard(c) {
    return [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `N:${c.lastName};${c.firstName};;;`,
      `FN:${c.fullName}`,
      `ORG:${c.org}`,
      `TITLE:${c.title}`,
      `TEL;TYPE=CELL,VOICE:${c.phone}`,
      `EMAIL;TYPE=INTERNET:${c.email}`,
      `URL:${c.website}`,
      `ADR;TYPE=WORK:;;${c.address};;;;`,
      "END:VCARD",
    ].join("\r\n");
  }

  async function downloadVCard() {
    const vcf = buildVCard(contact);
    const fileName = `${contact.firstName}_${contact.lastName}.vcf`;

    // Intentamos primero con Web Share API
    let shared = false;
    if (navigator.canShare) {
      try {
        const file = new File([vcf], fileName, { type: "text/vcard" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Guardar Contacto',
          });
          toast("Contacto procesado");
          shared = true;
        }
      } catch (err) {
        if (err.name === 'AbortError') {
          return; // El usuario canceló, no hacemos nada más
        }
        // Si hay otro error, continuamos con la descarga clásica
        console.error("Web Share API falló:", err);
      }
    }

    if (!shared) {
      try {
        // Descarga clásica
        const blob = new Blob([vcf], { type: "text/vcard;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        toast("Descargado. Revisa tus notificaciones.");
      } catch (e) {
        // Si hasta esto falla, mostramos el modal
        const vcardModal = document.getElementById('vcardFallbackModal');
        if(vcardModal) vcardModal.classList.add('show');
      }
    }
  }

  async function shareCard() {
    const shareData = {
      title: contact.fullName,
      text: `${contact.fullName} — ${contact.title}`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (_) { /* cancelado */ }
    } else if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        toast("Enlace copiado al portapapeles");
      } catch (_) {
        toast("No se pudo compartir");
      }
    } else {
      toast("Compartir no disponible");
    }
  }

  function setupModals() {
    const vcardModal = document.getElementById('vcardFallbackModal');
    const closeVCardBtn = document.getElementById('closeVCardModal');
    const copyVCardData = document.getElementById('copyVCardData');

    if(closeVCardBtn) {
      closeVCardBtn.addEventListener('click', () => {
        vcardModal.classList.remove('show');
      });
    }

    if(copyVCardData) {
      copyVCardData.addEventListener('click', async () => {
        const textToCopy = `Nombre: ${contact.fullName}\nTeléfono: ${contact.phone}\nEmail: ${contact.email}`;
        try {
          await navigator.clipboard.writeText(textToCopy);
          toast("Datos copiados");
          vcardModal.classList.remove('show');
        } catch (err) {
          toast("Error al copiar");
        }
      });
    }

    const iosInstallModal = document.getElementById('iosInstallModal');
    const closeIosInstall = document.getElementById('closeIosInstall');
    if(closeIosInstall) {
      closeIosInstall.addEventListener('click', () => {
        iosInstallModal.classList.remove('show');
      });
    }

    // Modal Splash Promo
    const splashPromoModal = document.getElementById('splashPromoModal');
    const closeSplashBtn = document.getElementById('closeSplashBtn');

    if (splashPromoModal) {
      // Mostrar solo si no se ha mostrado en la sesión
      if (!sessionStorage.getItem('splashShown')) {
        setTimeout(() => {
          splashPromoModal.classList.add('show');
          sessionStorage.setItem('splashShown', 'true');
        }, 800); // Pequeño retraso al cargar
      }

      if (closeSplashBtn) {
        closeSplashBtn.addEventListener('click', () => {
          splashPromoModal.classList.remove('show');
        });
      }
    }

    // Modal Video
    const videoModal = document.getElementById('videoModal');
    const openVideoBtn = document.getElementById('openVideoBtn');
    const closeVideoBtn = document.getElementById('closeVideoBtn');
    const iframeVideo = document.querySelector('#videoModal iframe');

    if (openVideoBtn && videoModal) {
      openVideoBtn.addEventListener('click', () => {
        videoModal.classList.add('show');
      });
    }

    if (closeVideoBtn && videoModal) {
      closeVideoBtn.addEventListener('click', () => {
        videoModal.classList.remove('show');
        // Detener el video al cerrar
        if (iframeVideo) {
          const src = iframeVideo.src;
          iframeVideo.src = src; 
        }
      });
    }
  }

  function registerPWA() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
          .then(registration => console.log('SW registered: ', registration.scope))
          .catch(err => console.log('SW registration failed: ', err));
      });
    }

    let deferredPrompt;
    const installAppBtn = document.getElementById('installAppBtn');
    const iosInstallModal = document.getElementById('iosInstallModal');

    // Detección de iOS
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    // Detección de si ya está en modo standalone (instalada)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

    if (!installAppBtn) return;

    if (isStandalone) {
      installAppBtn.style.display = 'none';
      return;
    }

    if (isIOS) {
      // iOS: El botón abre el modal
      installAppBtn.addEventListener('click', () => {
        if(iosInstallModal) iosInstallModal.classList.add('show');
      });
    } else {
      // Android / Desktop logic
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
      });

      installAppBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') {
            installAppBtn.style.display = 'none';
          }
          deferredPrompt = null;
        } else {
          // Si no hay prompt (ej. se abre desde archivo local sin servidor), mostrar mensaje
          toast("Usa la opción 'Instalar' o 'Añadir a inicio' del navegador");
        }
      });

      window.addEventListener('appinstalled', () => {
        installAppBtn.style.display = 'none';
        deferredPrompt = null;
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const save = document.getElementById("saveContact");
    const share = document.getElementById("shareCard");
    if (save) save.addEventListener("click", downloadVCard);
    if (share) share.addEventListener("click", shareCard);

    setupModals();
    registerPWA();

    const form = document.getElementById("contactForm");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Enviando...';
        submitBtn.disabled = true;

        const data = new FormData(form);
        const name = data.get("nombre");
        const email = data.get("email");
        const tel = data.get("telefono") || "No especificado";
        const msg = data.get("mensaje");

        try {
          const response = await fetch("https://formsubmit.co/ajax/davi.gr7@gmail.com", {
            method: "POST",
            headers: { 
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify({
              _subject: `Nueva Consulta Legal de ${name}`,
              _template: "table",
              Nombre: name,
              Correo: email,
              Teléfono: tel,
              Mensaje: msg
            })
          });

          if (response.ok) {
            toast("¡Mensaje enviado con éxito!");
            form.innerHTML = `
              <div style="text-align: center; padding: 20px;">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--neon)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 15px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <h2 style="margin:0 0 10px;">¡Gracias por contactarme!</h2>
                <p style="color: var(--muted); font-size: 14px;">He recibido tu mensaje. Me pondré en contacto contigo a la brevedad.</p>
                <button type="button" onclick="location.reload()" style="margin-top: 15px; width: auto; padding: 10px 20px;">Volver</button>
              </div>
            `;
          } else {
            throw new Error("Respuesta no válida del servidor");
          }
        } catch (error) {
          toast("Hubo un error al enviar. Inténtalo de nuevo.");
          submitBtn.textContent = originalText;
          submitBtn.disabled = false;
        }
      });
    }
  });
})();


const form = document.getElementById("reviewForm");

if (form) {

    form.addEventListener("submit", async (e) => {

        e.preventDefault();

        try {

            await addDoc(collection(db, "resenas"), {

                nombre: document.getElementById("nombre").value.trim(),

                comentario: document.getElementById("comentario").value.trim(),

                estrellas: parseInt(document.getElementById("estrellas").value),

                aprobada: false,

                origen: "web",

                fecha: serverTimestamp(),

                fotoperfil: ""

            });

            form.innerHTML = `
              <div style="text-align: center; padding: 20px;">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--neon)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 15px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <h2 style="margin:0 0 10px; color: #fff;">¡Gracias por tu reseña!</h2>
                <p style="color: var(--muted); font-size: 14px;">Tu opinión es muy valiosa para nosotros y para futuros huéspedes.</p>
                <button type="button" onclick="location.reload()" style="margin-top: 15px; width: auto; padding: 10px 20px;">Escribir otra reseña</button>
              </div>
            `;
            // Recargar la lista para mostrar la nueva reseña de inmediato
            if (typeof loadReviews === "function") {
                loadReviews();
            }
        } catch (error) {
            console.error("ERROR FIRESTORE:", error);
            alert(error.message);
        }
    });
}

const listaTestimonios = document.getElementById("listaTestimonios");
if (listaTestimonios) {
    async function loadReviews() {
        try {
            // Cargar reseñas ordenadas por fecha
            const q = query(collection(db, "resenas"), orderBy("fecha", "desc"));
            const querySnapshot = await getDocs(q);
            
            listaTestimonios.innerHTML = "";
            
            if (querySnapshot.empty) {
                listaTestimonios.innerHTML = "<p style='text-align:center; color: var(--muted);'>Aún no hay reseñas. ¡Sé el primero en opinar!</p>";
                return;
            }

            let loadedCount = 0;
            querySnapshot.forEach((doc) => {
                const data = doc.data();
                
                // Si deseas filtrar solo aprobadas, descomenta la siguiente línea:
                // if (data.aprobada === false) return; 

                loadedCount++;
                const stars = "★".repeat(data.estrellas || 5) + "☆".repeat(5 - (data.estrellas || 5));
                
                let dateStr = "Recientemente";
                if (data.fecha) {
                    const date = data.fecha.toDate();
                    dateStr = date.toLocaleDateString("es-ES", { year: 'numeric', month: 'long', day: 'numeric' });
                }

                const card = document.createElement("article");
                card.className = "review-card";
                card.innerHTML = `
                    <div class="review-header">
                        <div>
                            <div class="review-name">${data.nombre}</div>
                            <span class="review-date">${dateStr}</span>
                        </div>
                        <div class="review-stars">${stars}</div>
                    </div>
                    <p class="review-body">"${data.comentario}"</p>
                `;
                listaTestimonios.appendChild(card);
            });
            
            if (loadedCount === 0) {
               listaTestimonios.innerHTML = "<p style='text-align:center; color: var(--muted);'>Las reseñas están siendo revisadas antes de publicarse.</p>";
            }

        } catch (error) {
            console.error("Error cargando reseñas:", error);
            listaTestimonios.innerHTML = "<p style='text-align:center; color: var(--muted);'>No se pudieron cargar las reseñas en este momento.</p>";
        }
    }
    
    loadReviews();
}