'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ActiveSelection,
  Canvas as FabricCanvas,
  Circle,
  Ellipse,
  FabricImage,
  FabricObject,
  Group,
  Rect,
  Shadow,
  Textbox,
} from 'fabric';
import { AppShell } from '@/components/app-shell';
import { uploadToMedia } from '@/lib/activity';
import { FONT_LABELS, FONT_OPTIONS, normalizeHex, textColorOn, uid } from '@/lib/canvas';
import { MENU_CATALOG, MENU_CATEGORIES, type MenuDishItem } from '@/lib/menu-catalog';
import type { CanvasDoc, CanvasElement, FoodImage, PosterStatus, TemplateRow } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  ChevronLeft,
  Save,
  Loader2,
  Trash2,
  Copy,
  Upload,
  Square,
  Circle as CircleIcon,
  Type,
  ImageIcon,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Download,
  CalendarClock,
  CheckCircle2,
  Wand2,
  Library,
  Layers,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Grid,
  Hand,
  Combine,
  Ungroup,
  LayoutTemplate,
  Sparkles,
  RotateCcw,
  UtensilsCrossed,
  Eraser,
  BadgeCheck,
} from 'lucide-react';

interface EditorProps {
  mode: 'poster' | 'template';
  entityId: string;
}

interface LayerSummary {
  id: string;
  label: string;
  type: string;
  visible: boolean;
  locked: boolean;
}

interface SelectedProps {
  id: string;
  type: 'text' | 'image' | 'shape' | 'group' | 'multi';
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  opacity: number;
  // text
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fill?: string;
  textBackgroundColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  charSpacing?: number;
  lineHeight?: number;
  // shape
  rx?: number;
  stroke?: string;
  strokeWidth?: number;
  shadowBlur?: number;
  shadowColor?: string;
  // image
  maskShape?: 'none' | 'circle' | 'rounded';
}

const CUSTOM_KEYS = ['mcId', 'mcRoleTag', 'mcFoodImageId', 'mcName', 'mcSrc', 'mcMaskShape', 'mcFit', 'mcUppercase', 'originX', 'originY'];

FabricObject.ownDefaults.originX = 'left';
FabricObject.ownDefaults.originY = 'top';
FabricObject.ownDefaults.minScaleLimit = 0.02;
FabricObject.ownDefaults.cornerSize = 8;
FabricObject.ownDefaults.touchCornerSize = 14;
FabricObject.ownDefaults.padding = 4;
FabricObject.ownDefaults.transparentCorners = false;
FabricObject.ownDefaults.cornerColor = '#FFFFFF';
FabricObject.ownDefaults.cornerStrokeColor = '#09090B';
FabricObject.ownDefaults.borderColor = '#38BDF8';
Textbox.ownDefaults.objectCaching = false;

function getMeta(obj: FabricObject, key: string): any {
  return (obj as any)[key];
}

function setMeta(obj: FabricObject, key: string, val: any) {
  (obj as any)[key] = val;
}

export function PosterStudioEditor({ mode, entityId }: EditorProps) {
  const router = useRouter();
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<FabricCanvas | null>(null);
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef<number>(-1);
  const applyingHistoryRef = useRef(false);
  const historyDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clipboardRef = useRef<FabricObject[]>([]);
  const clipboardPasteStepRef = useRef(1);
  const keyHandlersRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const panningRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('Untitled poster');
  const [category, setCategory] = useState("Today's Special");
  const [status, setStatus] = useState<PosterStatus>('draft');
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1350);
  const [bgColor, setBgColor] = useState('#09090B');
  const [publishAt, setPublishAt] = useState<string | null>(null);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sourceTemplateId, setSourceTemplateId] = useState<string | null>(null);
  const [syncTemplateOnSave, setSyncTemplateOnSave] = useState(true);
  const [lastSavedLabel, setLastSavedLabel] = useState<string>('');
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const [zoom, setZoom] = useState(0.5);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [panMode, setPanMode] = useState(false);
  const [eraseMode, setEraseMode] = useState(false);
  const [erasePreview, setErasePreview] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const eraseDragRef = useRef<{ startX: number; startY: number } | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const [layers, setLayers] = useState<LayerSummary[]>([]);
  const [selectedProps, setSelectedProps] = useState<SelectedProps | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Dialogs
  const [exportOpen, setExportOpen] = useState(false);
  const [exportScale, setExportScale] = useState<number>(2);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryReplaceMode, setLibraryReplaceMode] = useState<'add' | 'replace' | 'fill_shape'>('add');
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState('all');
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [foodImages, setFoodImages] = useState<FoodImage[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategory, setMenuCategory] = useState('all');
  const [menuVegFilter, setMenuVegFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [menuIncludePhoto, setMenuIncludePhoto] = useState(true);

  // AI Copywriter dialog
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyDish, setCopyDish] = useState('');
  const [copyPrice, setCopyPrice] = useState('');
  const [copyDiscount, setCopyDiscount] = useState('');
  const [copyTone, setCopyTone] = useState('bold, appetizing');
  const [copyBusy, setCopyBusy] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copyResults, setCopyResults] = useState<Record<string, string[]> | null>(null);

  const recoveryKey = `mc_autosave_${mode}_${entityId}`;

  const refreshLayersAndSelection = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const objs = fc.getObjects();
    setLayers(
      [...objs].reverse().map((obj, idx) => ({
        id: getMeta(obj, 'mcId') || `obj_${idx}`,
        label:
          getMeta(obj, 'mcName') ||
          (obj instanceof Textbox ? obj.text?.slice(0, 28) || 'Text' : obj.type === 'image' ? 'Image' : 'Shape'),
        type: obj.type || 'object',
        visible: obj.visible !== false,
        locked: Boolean(obj.lockMovementX),
      }))
    );

    const active = fc.getActiveObject();
    if (!active) {
      setSelectedProps(null);
      return;
    }

    if (active instanceof ActiveSelection) {
      setSelectedProps({
        id: 'multi',
        type: 'multi',
        left: Math.round(active.left ?? 0),
        top: Math.round(active.top ?? 0),
        width: Math.round(active.getScaledWidth()),
        height: Math.round(active.getScaledHeight()),
        angle: Math.round(active.angle ?? 0),
        opacity: active.opacity ?? 1,
      });
      return;
    }

    const isText = active instanceof Textbox;
    const isImg = active instanceof FabricImage;
    const isGrp = active instanceof Group;
    const shadow = active.shadow as Shadow | null;

    setSelectedProps({
      id: getMeta(active, 'mcId') || '',
      type: isText ? 'text' : isImg ? 'image' : isGrp ? 'group' : 'shape',
      left: Math.round(active.left ?? 0),
      top: Math.round(active.top ?? 0),
      width: Math.round(active.getScaledWidth()),
      height: Math.round(active.getScaledHeight()),
      angle: Math.round(active.angle ?? 0),
      opacity: active.opacity ?? 1,
      text: isText ? active.text : undefined,
      fontFamily: isText ? active.fontFamily : undefined,
      fontSize: isText ? active.fontSize : undefined,
      fontWeight: isText ? Number(active.fontWeight || 700) : undefined,
      fill: typeof active.fill === 'string' ? active.fill : '#FFFFFF',
      textBackgroundColor: isText ? (active.backgroundColor as string) || '' : undefined,
      textAlign: isText ? ((active.textAlign as 'left' | 'center' | 'right') || 'left') : undefined,
      charSpacing: isText ? active.charSpacing ?? 0 : undefined,
      lineHeight: isText ? active.lineHeight ?? 1.2 : undefined,
      rx: active instanceof Rect ? active.rx ?? 0 : undefined,
      stroke: typeof active.stroke === 'string' ? active.stroke : '',
      strokeWidth: active.strokeWidth ?? 0,
      shadowBlur: shadow?.blur ?? 0,
      shadowColor: shadow?.color ?? '#000000',
      maskShape: getMeta(active, 'mcMaskShape') || 'none',
    });
  }, []);

  const pushHistory = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc || applyingHistoryRef.current) return;
    const json = JSON.stringify((fc as any).toDatalessJSON(CUSTOM_KEYS));
    const slice = historyRef.current.slice(0, historyIdxRef.current + 1);
    if (slice[slice.length - 1] === json) return;
    slice.push(json);
    if (slice.length > 40) slice.shift();
    historyRef.current = slice;
    historyIdxRef.current = slice.length - 1;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(false);
    setDirty(true);
    try {
      localStorage.setItem(recoveryKey, json);
    } catch {
      // ignore storage quota errors
    }
  }, [recoveryKey]);

  const scheduleHistoryPush = useCallback(() => {
    if (historyDebounceRef.current) clearTimeout(historyDebounceRef.current);
    historyDebounceRef.current = setTimeout(() => {
      pushHistory();
    }, 350);
  }, [pushHistory]);

  const elementToFabricObject = useCallback(async (el: CanvasElement): Promise<FabricObject | null> => {
    const common = {
      originX: 'left' as const,
      originY: 'top' as const,
      left: el.x,
      top: el.y,
      angle: el.rotation || 0,
      opacity: el.opacity ?? 1,
      visible: el.visible !== false,
      lockMovementX: Boolean(el.locked),
      lockMovementY: Boolean(el.locked),
      lockScalingX: Boolean(el.locked),
      lockScalingY: Boolean(el.locked),
      lockRotation: Boolean(el.locked),
      hasControls: !el.locked,
      selectable: !el.locked,
      evented: !el.locked,
      stroke: el.stroke || undefined,
      strokeWidth: el.strokeWidth || 0,
      shadow:
        el.shadowBlur && el.shadowColor
          ? new Shadow({
              color: el.shadowColor,
              blur: el.shadowBlur,
              offsetX: el.shadowOffsetX ?? 0,
              offsetY: el.shadowOffsetY ?? 4,
            })
          : undefined,
    };

    let obj: FabricObject | null = null;
    if (el.type === 'text') {
      const content = el.uppercase ? (el.text || '').toUpperCase() : el.text || '';
      obj = new Textbox(content, {
        ...common,
        width: Math.max(40, el.width || 400),
        fontSize: el.fontSize || 40,
        fontFamily: el.fontFamily || 'Montserrat, sans-serif',
        fontWeight: el.fontWeight || 700,
        fill: el.color || '#FFFFFF',
        backgroundColor: el.textBackground || '',
        textAlign: el.align || 'left',
        lineHeight: el.lineHeight || 1.2,
        charSpacing: (el.letterSpacing || 0) * 20,
      });
      obj.setControlsVisibility({ mt: false, mb: false });
    } else if (el.type === 'shape') {
      if (el.shape === 'ellipse') {
        obj = new Ellipse({
          ...common,
          rx: Math.max(10, (el.width || 200) / 2),
          ry: Math.max(10, (el.height || 200) / 2),
          fill: el.fill || '#FACC15',
        });
      } else {
        obj = new Rect({
          ...common,
          width: Math.max(20, el.width || 200),
          height: Math.max(20, el.height || 200),
          rx: el.radius || 0,
          ry: el.radius || 0,
          fill: el.fill || '#FACC15',
        });
      }
    } else if (el.type === 'image' && el.src) {
      try {
        const img = await FabricImage.fromURL(el.src, { crossOrigin: 'anonymous' });
        const natW = img.width || 400;
        const natH = img.height || 400;
        const targetW = el.width || natW;
        const targetH = el.height || natH;

        if (el.fit !== 'contain' && Math.abs(targetW / targetH - natW / natH) > 0.05) {
          const coverScale = Math.max(targetW / natW, targetH / natH);
          const cropW = targetW / coverScale;
          const cropH = targetH / coverScale;
          img.set({
            ...common,
            cropX: Math.max(0, (natW - cropW) / 2),
            cropY: Math.max(0, (natH - cropH) / 2),
            width: cropW,
            height: cropH,
            scaleX: coverScale,
            scaleY: coverScale,
          });
        } else {
          img.set({
            ...common,
            scaleX: targetW / natW,
            scaleY: targetH / natH,
          });
        }

        const curW = img.width || natW;
        const curH = img.height || natH;
        if (el.maskShape === 'circle') {
          const r = Math.min(curW, curH) / 2;
          img.set({ clipPath: new Circle({ radius: r, originX: 'center', originY: 'center' }) });
        } else if (el.maskShape === 'rounded') {
          img.set({
            clipPath: new Rect({
              width: curW,
              height: curH,
              rx: Math.min(curW, curH) * 0.08,
              ry: Math.min(curW, curH) * 0.08,
              originX: 'center',
              originY: 'center',
            }),
          });
        }
        obj = img;
      } catch {
        obj = new Rect({
          ...common,
          width: el.width || 300,
          height: el.height || 300,
          fill: '#27272A',
          stroke: '#FACC15',
          strokeWidth: 2,
        });
      }
    }

    if (obj) {
      setMeta(obj, 'mcId', el.id || uid());
      setMeta(obj, 'mcRoleTag', el.roleTag || 'general');
      setMeta(obj, 'mcFoodImageId', el.foodImageId || null);
      setMeta(obj, 'mcName', el.name || el.type);
      setMeta(obj, 'mcSrc', el.src || null);
      setMeta(obj, 'mcMaskShape', el.maskShape || 'none');
      setMeta(obj, 'mcFit', el.fit || 'cover');
      setMeta(obj, 'mcUppercase', Boolean(el.uppercase));
    }
    return obj;
  }, []);

  const serializeFabricToDoc = useCallback((): CanvasDoc => {
    const fc = fabricRef.current;
    if (!fc) return { backgroundColor: bgColor, elements: [] };
    const objs = fc.getObjects();
    const elements: CanvasElement[] = objs.map((obj) => {
      const id = getMeta(obj, 'mcId') || uid();
      const base: CanvasElement = {
        id,
        name: getMeta(obj, 'mcName') || obj.type || 'Layer',
        roleTag: getMeta(obj, 'mcRoleTag') || 'general',
        type: obj instanceof Textbox ? 'text' : obj instanceof FabricImage ? 'image' : 'shape',
        x: Math.round(obj.left ?? 0),
        y: Math.round(obj.top ?? 0),
        width: Math.round(obj.getScaledWidth()),
        height: Math.round(obj.getScaledHeight()),
        rotation: Math.round(obj.angle ?? 0),
        opacity: Number((obj.opacity ?? 1).toFixed(2)),
        locked: Boolean(obj.lockMovementX),
        visible: obj.visible !== false,
        stroke: typeof obj.stroke === 'string' ? obj.stroke : undefined,
        strokeWidth: obj.strokeWidth || undefined,
      };
      if (obj.shadow instanceof Shadow) {
        base.shadowColor = obj.shadow.color;
        base.shadowBlur = obj.shadow.blur;
        base.shadowOffsetX = obj.shadow.offsetX;
        base.shadowOffsetY = obj.shadow.offsetY;
      }
      if (obj instanceof Textbox) {
        base.text = obj.text || '';
        base.fontSize = obj.fontSize || 40;
        base.fontFamily = obj.fontFamily || 'Montserrat, sans-serif';
        base.fontWeight = Number(obj.fontWeight || 700);
        base.color = typeof obj.fill === 'string' ? obj.fill : '#FFFFFF';
        base.textBackground = (obj.backgroundColor as string) || undefined;
        base.align = (obj.textAlign as 'left' | 'center' | 'right') || 'left';
        base.lineHeight = obj.lineHeight || 1.2;
        base.letterSpacing = (obj.charSpacing || 0) / 20;
        base.uppercase = Boolean(getMeta(obj, 'mcUppercase'));
      } else if (obj instanceof FabricImage) {
        base.src = getMeta(obj, 'mcSrc') || obj.getSrc();
        base.foodImageId = getMeta(obj, 'mcFoodImageId') || null;
        base.fit = getMeta(obj, 'mcFit') || 'cover';
        base.maskShape = getMeta(obj, 'mcMaskShape') || 'none';
      } else if (obj instanceof Ellipse) {
        base.shape = 'ellipse';
        base.fill = typeof obj.fill === 'string' ? obj.fill : '#FACC15';
      } else if (obj instanceof Rect) {
        base.shape = 'rect';
        base.fill = typeof obj.fill === 'string' ? obj.fill : '#FACC15';
        base.radius = obj.rx || 0;
      }
      return base;
    });

    return {
      backgroundColor: bgColor,
      elements,
      fabricJson: { ...(fc as any).toDatalessJSON(CUSTOM_KEYS), mcOriginLeft: true },
    };
  }, [bgColor]);

  // Initialize Fabric canvas & load entity
  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        const endpoint = mode === 'poster' ? `/api/posters/${entityId}` : `/api/templates/${entityId}`;
        const entityRes = await fetch(endpoint, { cache: 'no-store' });

        if (!entityRes.ok) {
          window.alert(`${mode === 'poster' ? 'Poster' : 'Template'} not found.`);
          router.push(mode === 'poster' ? '/posters' : '/templates');
          return;
        }

        const entityJson = await entityRes.json();
        const item = mode === 'poster' ? entityJson.poster : entityJson.template;
        if (disposed) return;

        // Defer secondary library fetches until after editor entity resolves so canvas boots immediately
        void Promise.all([
          fetch('/api/templates', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { templates: [] })),
          fetch('/api/food-images', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { images: [] })),
        ])
          .then(([tplJson, foodJson]) => {
            if (disposed) return;
            setTemplates(tplJson.templates ?? []);
            setFoodImages(foodJson.images ?? []);
          })
          .catch(() => {});

        setTitle(item.title || item.name || 'Untitled');
        if (item.category) setCategory(item.category);
        if (item.status) setStatus(item.status);
        if (mode === 'poster') {
          setSourceTemplateId(item.template_id || null);
        }
        const w = Number(item.width) || 1080;
        const h = Number(item.height) || 1350;
        const bg = item.background_color || item.layout?.backgroundColor || '#09090B';
        setWidth(w);
        setHeight(h);
        setBgColor(bg);
        if (item.publish_at) setPublishAt(item.publish_at);
        if (item.timezone) setTimezone(item.timezone);

        const fitZoom = Math.min(0.65, 620 / Math.max(w, h));
        setZoom(Number(fitZoom.toFixed(2)));
        setLoading(false);

        // Wait one animation frame for <canvas> element mount
        await new Promise((r) => requestAnimationFrame(() => r(undefined)));
        if (disposed || !canvasElRef.current) return;

        // Wait briefly for web fonts so slow networks don't block canvas mount, then re-render once ready
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await Promise.race([
            document.fonts.ready.catch(() => {}),
            new Promise<void>((r) => setTimeout(r, 450)),
          ]);
        }
        if (disposed || !canvasElRef.current) return;

        const fc = new FabricCanvas(canvasElRef.current, {
          width: Math.round(w * fitZoom),
          height: Math.round(h * fitZoom),
          backgroundColor: bg,
          preserveObjectStacking: true,
          selection: true,
          enableRetinaScaling: true,
        });
        fc.setZoom(fitZoom);
        fabricRef.current = fc;

        const docLayout: CanvasDoc = item.layout || { elements: [] };
        if (
          docLayout.fabricJson &&
          (docLayout.fabricJson as any).mcOriginLeft === true &&
          Array.isArray((docLayout.fabricJson as any).objects)
        ) {
          await fc.loadFromJSON(docLayout.fabricJson);
          fc.backgroundColor = bg;
        } else {
          // Load all canvas images/elements concurrently while preserving exact z-order
          const fabricObjects = await Promise.all(
            (docLayout.elements || []).map((el) => elementToFabricObject(el))
          );
          if (disposed) return;
          for (const fo of fabricObjects) {
            if (fo) fc.add(fo);
          }
        }
        fc.renderAll();

        if (typeof document !== 'undefined' && document.fonts?.ready) {
          void document.fonts.ready.then(() => {
            if (!disposed && fabricRef.current === fc) {
              fc.requestRenderAll();
            }
          });
        }

        // Check local recovery snapshot
        try {
          const savedDraft = localStorage.getItem(recoveryKey);
          if (savedDraft) {
            setRecoveryNotice('Unsaved local autosave draft detected.');
          }
        } catch {
          // ignore
        }

        const initialJson = JSON.stringify((fc as any).toDatalessJSON(CUSTOM_KEYS));
        historyRef.current = [initialJson];
        historyIdxRef.current = 0;
        refreshLayersAndSelection();

        fc.on('selection:created', refreshLayersAndSelection);
        fc.on('selection:updated', refreshLayersAndSelection);
        fc.on('selection:cleared', refreshLayersAndSelection);
        fc.on('mouse:dblclick', (opt) => {
          const target = opt.target;
          if (!target || target.lockMovementX) return;
          if (target instanceof Textbox) {
            target.enterEditing();
            target.selectAll();
            fc.renderAll();
            return;
          }
          const roleTag = getMeta(target, 'mcRoleTag');
          if ((!(target instanceof FabricImage) || roleTag === 'decorative') && !(target instanceof Group)) {
            editOrAddTextForShape(target);
          }
        });
        fc.on('object:modified', () => {
          refreshLayersAndSelection();
          pushHistory();
        });
        fc.on('text:changed', () => {
          refreshLayersAndSelection();
          scheduleHistoryPush();
        });
        fc.on('object:moving', (opt) => {
          const target = opt.target;
          if (!target) return;
          if (snapToGrid) {
            target.set({
              left: Math.round((target.left ?? 0) / 10) * 10,
              top: Math.round((target.top ?? 0) / 10) * 10,
            });
          }
          // Center alignment snap guide within 10px
          const objCenter = (target.left ?? 0) + target.getScaledWidth() / 2;
          if (Math.abs(objCenter - w / 2) < 10) {
            target.set({ left: w / 2 - target.getScaledWidth() / 2 });
          }
        });
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      disposed = true;
      if (historyDebounceRef.current) clearTimeout(historyDebounceRef.current);
      fabricRef.current?.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, mode]);

  // Update background color, zoom, & canvas dimensions live
  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    fc.backgroundColor = bgColor;
    fc.setZoom(zoom);
    fc.setDimensions({ width: Math.round(width * zoom), height: Math.round(height * zoom) });
    fc.renderAll();
  }, [bgColor, width, height, zoom]);

  // Reliable background autosave every 15s when dirty
  useEffect(() => {
    if (!dirty || loading) return;
    const timer = setTimeout(() => {
      void handleSave(true);
    }, 15000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, loading, title, width, height, bgColor]);

  // Keyboard shortcuts: Delete/Backspace, Ctrl+C/V/D/Z/Y/S, Arrow nudge, Escape
  keyHandlersRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    const isMod = e.ctrlKey || e.metaKey;

    if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
      if (isMod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave(false);
      }
      return;
    }

    const fc = fabricRef.current;
    if (!fc) return;
    const active = fc.getActiveObject();
    if (active instanceof Textbox && active.isEditing) {
      return;
    }

    const key = e.key.toLowerCase();
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (active) {
        e.preventDefault();
        deleteSelected();
      }
    } else if (isMod && key === 'c') {
      if (active) {
        e.preventDefault();
        void copySelected();
      }
    } else if (isMod && key === 'v') {
      if (clipboardRef.current.length > 0) {
        e.preventDefault();
        void pasteClipboard();
      }
    } else if (isMod && key === 'd') {
      if (active) {
        e.preventDefault();
        void duplicateSelected();
      }
    } else if (isMod && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      void undo();
    } else if ((isMod && key === 'y') || (isMod && e.shiftKey && key === 'z')) {
      e.preventDefault();
      void redo();
    } else if (isMod && key === 's') {
      e.preventDefault();
      void handleSave(false);
    } else if (e.key === 'Escape') {
      if (active) {
        fc.discardActiveObject();
        fc.renderAll();
        refreshLayersAndSelection();
      }
    } else if (
      active &&
      !active.lockMovementX &&
      (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
    ) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 2;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      active.set({ left: (active.left ?? 0) + dx, top: (active.top ?? 0) + dy });
      active.setCoords();
      fc.renderAll();
      refreshLayersAndSelection();
      pushHistory();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyHandlersRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function renderAtNativeScale(format: 'png' | 'jpeg', quality: number, multiplier: number): string {
    const fc = fabricRef.current;
    if (!fc) return '';
    fc.discardActiveObject();
    fc.setZoom(1);
    fc.setDimensions({ width, height });
    fc.renderAll();
    const dataUrl = fc.toDataURL({ format, quality, multiplier });
    fc.setZoom(zoom);
    fc.setDimensions({ width: Math.round(width * zoom), height: Math.round(height * zoom) });
    fc.renderAll();
    return dataUrl;
  }

  async function handleSave(isAuto = false) {
    const fc = fabricRef.current;
    if (!fc) return;
    setSaving(true);
    try {
      const doc = serializeFabricToDoc();
      const thumbDataUrl = renderAtNativeScale('jpeg', 0.85, Math.min(0.6, 540 / width));
      const endpoint = mode === 'poster' ? `/api/posters/${entityId}` : `/api/templates/${entityId}`;
      const body =
        mode === 'poster'
          ? {
              title,
              status,
              width,
              height,
              backgroundColor: bgColor,
              layout: doc,
              previewUrl: thumbDataUrl,
              versionNote: isAuto ? 'Autosaved' : 'Manual save',
            }
          : {
              name: title,
              category,
              width,
              height,
              layout: doc,
              previewUrl: thumbDataUrl,
              note: isAuto ? 'Autosaved template' : 'Saved template',
            };

      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        if (!isAuto) {
          const err = await res.json();
          window.alert(err.error || 'Could not save changes.');
        }
        return;
      }

      // Sync updated dishes & live preview image directly back into the exact source template listing
      if (!isAuto && mode === 'poster' && sourceTemplateId && syncTemplateOnSave) {
        await fetch(`/api/templates/${sourceTemplateId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            width,
            height,
            layout: doc,
            previewUrl: thumbDataUrl,
            note: `Updated from poster "${title}"`,
          }),
        }).catch(() => {});
      }

      setDirty(false);
      setRecoveryNotice(null);
      try {
        localStorage.removeItem(recoveryKey);
      } catch {
        // ignore
      }
      setLastSavedLabel(
        isAuto
          ? `Autosaved ${new Date().toLocaleTimeString()}`
          : mode === 'poster' && sourceTemplateId && syncTemplateOnSave
          ? `Saved Poster & Template ${new Date().toLocaleTimeString()}`
          : `Saved ${new Date().toLocaleTimeString()}`
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveAsNewTemplate() {
    const fc = fabricRef.current;
    if (!fc) return;
    setSaving(true);
    try {
      const doc = serializeFabricToDoc();
      const thumbDataUrl = renderAtNativeScale('jpeg', 0.85, Math.min(0.6, 540 / width));
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: title.replace(/\s+Poster$/i, '').trim() || title,
          category: category || "Today's Special",
          width,
          height,
          layout: doc,
          previewUrl: thumbDataUrl,
          isFlatTemplate: false,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSourceTemplateId(data.template?.id || null);
        setLastSavedLabel(`Saved to Templates ${new Date().toLocaleTimeString()}`);
      } else {
        window.alert('Could not save as template.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function restoreLocalDraft() {
    const fc = fabricRef.current;
    if (!fc) return;
    const raw = localStorage.getItem(recoveryKey);
    if (!raw) return;
    applyingHistoryRef.current = true;
    await fc.loadFromJSON(JSON.parse(raw));
    fc.renderAll();
    applyingHistoryRef.current = false;
    setRecoveryNotice(null);
    setDirty(true);
    refreshLayersAndSelection();
  }

  async function undo() {
    const fc = fabricRef.current;
    if (!fc || historyIdxRef.current <= 0) return;
    applyingHistoryRef.current = true;
    historyIdxRef.current -= 1;
    await fc.loadFromJSON(JSON.parse(historyRef.current[historyIdxRef.current]));
    fc.backgroundColor = bgColor;
    fc.renderAll();
    applyingHistoryRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
    refreshLayersAndSelection();
  }

  async function redo() {
    const fc = fabricRef.current;
    if (!fc || historyIdxRef.current >= historyRef.current.length - 1) return;
    applyingHistoryRef.current = true;
    historyIdxRef.current += 1;
    await fc.loadFromJSON(JSON.parse(historyRef.current[historyIdxRef.current]));
    fc.backgroundColor = bgColor;
    fc.renderAll();
    applyingHistoryRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
    refreshLayersAndSelection();
  }

  function addTextPreset(label: string, text: string, fontSize: number, color = '#FFFFFF', fontWeight = 800) {
    const fc = fabricRef.current;
    if (!fc) return;
    const tb = new Textbox(text, {
      originX: 'left',
      originY: 'top',
      left: Math.round(width * 0.1),
      top: Math.round(height * 0.2),
      width: Math.round(width * 0.8),
      fontSize,
      fontFamily: 'Montserrat, sans-serif',
      fontWeight,
      fill: color,
      textAlign: 'left',
      lineHeight: 1.15,
    });
    tb.setControlsVisibility({ mt: false, mb: false });
    setMeta(tb, 'mcId', uid());
    setMeta(tb, 'mcName', label);
    fc.add(tb);
    fc.setActiveObject(tb);
    tb.enterEditing();
    tb.selectAll();
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function insertMenuDish(dish: MenuDishItem) {
    const fc = fabricRef.current;
    if (!fc) return;
    if (menuIncludePhoto && dish.imageUrl) {
      await addOrReplaceImage(dish.imageUrl, dish.name, null, 'add');
    }
    const dishTb = new Textbox(dish.name.toUpperCase(), {
      originX: 'left',
      originY: 'top',
      left: Math.round(width * 0.1),
      top: Math.round(height * 0.64),
      width: Math.round(width * 0.58),
      fontSize: 42,
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 800,
      fill: '#FFFFFF',
      textAlign: 'left',
      lineHeight: 1.1,
    });
    setMeta(dishTb, 'mcId', uid());
    setMeta(dishTb, 'mcName', `Dish: ${dish.name}`);

    const priceTb = new Textbox(dish.price, {
      originX: 'left',
      originY: 'top',
      left: Math.round(width * 0.7),
      top: Math.round(height * 0.64),
      width: Math.round(width * 0.22),
      fontSize: 50,
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 900,
      fill: '#FACC15',
      textAlign: 'right',
      lineHeight: 1.1,
    });
    setMeta(priceTb, 'mcId', uid());
    setMeta(priceTb, 'mcName', `Price: ${dish.price}`);

    fc.add(dishTb);
    fc.add(priceTb);
    fc.setActiveObject(dishTb);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function addShapePreset(kind: 'rect' | 'ellipse' | 'badge') {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj =
      kind === 'ellipse'
        ? new Ellipse({
            originX: 'left',
            originY: 'top',
            left: Math.round(width * 0.3),
            top: Math.round(height * 0.35),
            rx: 140,
            ry: 140,
            fill: '#FACC15',
          })
        : new Rect({
            originX: 'left',
            originY: 'top',
            left: Math.round(width * 0.2),
            top: Math.round(height * 0.4),
            width: kind === 'badge' ? 320 : 360,
            height: kind === 'badge' ? 72 : 240,
            rx: kind === 'badge' ? 36 : 16,
            ry: kind === 'badge' ? 36 : 16,
            fill: '#FACC15',
          });
    setMeta(obj, 'mcId', uid());
    setMeta(obj, 'mcName', kind === 'ellipse' ? 'Circle/Ellipse' : kind === 'badge' ? 'Promo Badge' : 'Rectangle');
    fc.add(obj);
    fc.setActiveObject(obj);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function addOrReplaceImage(
    url: string,
    label = 'Food Photo',
    foodImageId: string | null = null,
    modeAction: 'add' | 'replace' | 'fill_shape' = 'add'
  ) {
    const fc = fabricRef.current;
    if (!fc) return;
    const active = fc.getActiveObject();
    const img = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
    const natW = img.width || 600;
    const natH = img.height || 600;

    if (modeAction === 'fill_shape' && active && !(active instanceof FabricImage) && !(active instanceof Textbox)) {
      const targetW = active.getScaledWidth();
      const targetH = active.getScaledHeight();
      const isEllipseShape = active instanceof Ellipse || active instanceof Circle;
      const maskType: 'none' | 'circle' | 'rounded' = isEllipseShape
        ? 'circle'
        : active instanceof Rect && (active.rx || 0) > 0
        ? 'rounded'
        : 'none';
      const pad = Math.min(12, Math.round(Math.min(targetW, targetH) * 0.04));
      const innerW = Math.max(24, targetW - pad * 2);
      const innerH = Math.max(24, targetH - pad * 2);
      const coverScale = Math.max(innerW / natW, innerH / natH);
      const cropW = innerW / coverScale;
      const cropH = innerH / coverScale;

      img.set({
        originX: 'left',
        originY: 'top',
        left: (active.left ?? 0) + pad,
        top: (active.top ?? 0) + pad,
        angle: active.angle ?? 0,
        opacity: active.opacity ?? 1,
        cropX: Math.max(0, (natW - cropW) / 2),
        cropY: Math.max(0, (natH - cropH) / 2),
        width: cropW,
        height: cropH,
        scaleX: coverScale,
        scaleY: coverScale,
      });

      if (maskType === 'circle') {
        img.set({
          clipPath: new Circle({
            radius: Math.min(cropW, cropH) / 2,
            left: 0,
            top: 0,
            originX: 'center',
            originY: 'center',
          }),
        });
      } else if (maskType === 'rounded') {
        img.set({
          clipPath: new Rect({
            width: cropW,
            height: cropH,
            rx: Math.min(cropW, cropH) * 0.08,
            ry: Math.min(cropW, cropH) * 0.08,
            left: 0,
            top: 0,
            originX: 'center',
            originY: 'center',
          }),
        });
      }

      setMeta(img, 'mcId', uid());
      setMeta(img, 'mcName', label);
      setMeta(img, 'mcSrc', url);
      setMeta(img, 'mcFoodImageId', foodImageId);
      setMeta(img, 'mcMaskShape', maskType);
      fc.add(img);
      const shapeIdx = fc.getObjects().indexOf(active);
      if (shapeIdx >= 0) {
        fc.moveObjectTo(img, shapeIdx + 1);
      }
      fc.setActiveObject(img);
    } else if (modeAction === 'replace' && active instanceof FabricImage) {
      const targetW = active.getScaledWidth();
      const targetH = active.getScaledHeight();
      const prevMask = (getMeta(active, 'mcMaskShape') || 'none') as 'none' | 'circle' | 'rounded';
      const coverScale = Math.max(targetW / natW, targetH / natH);
      const cropW = targetW / coverScale;
      const cropH = targetH / coverScale;
      img.set({
        originX: 'left',
        originY: 'top',
        left: active.left,
        top: active.top,
        angle: active.angle,
        opacity: active.opacity,
        cropX: Math.max(0, (natW - cropW) / 2),
        cropY: Math.max(0, (natH - cropH) / 2),
        width: cropW,
        height: cropH,
        scaleX: coverScale,
        scaleY: coverScale,
      });
      if (prevMask === 'circle') {
        img.set({ clipPath: new Circle({ radius: Math.min(cropW, cropH) / 2, left: 0, top: 0, originX: 'center', originY: 'center' }) });
      } else if (prevMask === 'rounded') {
        img.set({
          clipPath: new Rect({
            width: cropW,
            height: cropH,
            rx: Math.min(cropW, cropH) * 0.08,
            ry: Math.min(cropW, cropH) * 0.08,
            left: 0,
            top: 0,
            originX: 'center',
            originY: 'center',
          }),
        });
      }
      setMeta(img, 'mcId', getMeta(active, 'mcId') || uid());
      setMeta(img, 'mcName', label);
      setMeta(img, 'mcSrc', url);
      setMeta(img, 'mcFoodImageId', foodImageId);
      setMeta(img, 'mcMaskShape', prevMask);
      fc.remove(active);
      fc.add(img);
      fc.setActiveObject(img);
    } else {
      const maxW = Math.min(640, width * 0.65);
      const scale = Math.min(maxW / natW, (height * 0.5) / natH, 1);
      img.set({
        originX: 'left',
        originY: 'top',
        left: Math.round((width - natW * scale) / 2),
        top: Math.round((height - natH * scale) / 2),
        scaleX: scale,
        scaleY: scale,
      });
      setMeta(img, 'mcId', uid());
      setMeta(img, 'mcName', label);
      setMeta(img, 'mcSrc', url);
      setMeta(img, 'mcFoodImageId', foodImageId);
      setMeta(img, 'mcMaskShape', 'none');
      fc.add(img);
      fc.setActiveObject(img);
    }
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function handleDeviceImage(file: File, modeAction: 'add' | 'replace' | 'fill_shape' = 'add') {
    const res = await uploadToMedia(file, 'posters', file.name);
    if (res.error || !res.url) {
      window.alert(res.error || 'Upload failed.');
      return;
    }
    await addOrReplaceImage(res.url, file.name, null, modeAction);
  }

  function updateActiveObject(patch: Record<string, any>) {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject();
    if (!fc || !active) return;

    if (patch.maskShape !== undefined && active instanceof FabricImage) {
      const natW = active.width || 400;
      const natH = active.height || 400;
      setMeta(active, 'mcMaskShape', patch.maskShape);
      if (patch.maskShape === 'circle') {
        active.set({
          clipPath: new Circle({
            radius: Math.min(natW, natH) / 2,
            left: 0,
            top: 0,
            originX: 'center',
            originY: 'center',
          }),
          dirty: true,
        });
      } else if (patch.maskShape === 'rounded') {
        active.set({
          clipPath: new Rect({
            width: natW,
            height: natH,
            rx: Math.min(natW, natH) * 0.08,
            ry: Math.min(natW, natH) * 0.08,
            left: 0,
            top: 0,
            originX: 'center',
            originY: 'center',
          }),
          dirty: true,
        });
      } else {
        active.set({ clipPath: undefined, dirty: true });
      }
      delete patch.maskShape;
    }

    if (patch.shadowBlur !== undefined || patch.shadowColor !== undefined) {
      const cur = (active.shadow as Shadow | null) || new Shadow({ color: '#000000', blur: 0, offsetX: 0, offsetY: 6 });
      const blur = patch.shadowBlur ?? cur.blur;
      const color = patch.shadowColor ?? cur.color;
      active.set({ shadow: blur > 0 ? new Shadow({ color, blur, offsetX: 0, offsetY: 6 }) : null });
      delete patch.shadowBlur;
      delete patch.shadowColor;
    }

    if (patch.rx !== undefined && active instanceof Rect) {
      active.set({ rx: patch.rx, ry: patch.rx });
      delete patch.rx;
    }

    if (patch.scaleFactor !== undefined) {
      const factor = Number(patch.scaleFactor) || 1;
      const prevW = active.getScaledWidth();
      const prevH = active.getScaledHeight();
      const nextScaleX = Math.max(0.03, (active.scaleX || 1) * factor);
      const nextScaleY = Math.max(0.03, (active.scaleY || 1) * factor);
      active.set({ scaleX: nextScaleX, scaleY: nextScaleY });
      // Keep object centered on its previous center when resizing from buttons/sliders
      const newW = active.getScaledWidth();
      const newH = active.getScaledHeight();
      active.set({
        left: (active.left ?? 0) + (prevW - newW) / 2,
        top: (active.top ?? 0) + (prevH - newH) / 2,
      });
      delete patch.scaleFactor;
    }

    if (patch.targetWidth !== undefined || patch.targetHeight !== undefined) {
      if (active instanceof Textbox) {
        if (patch.targetWidth !== undefined) {
          active.set({ width: Math.max(40, Number(patch.targetWidth) || 40) });
        }
      } else {
        const baseW = active.width || 1;
        const baseH = active.height || 1;
        if (patch.targetWidth !== undefined) {
          active.set({ scaleX: Math.max(20, Number(patch.targetWidth) || 20) / baseW });
        }
        if (patch.targetHeight !== undefined) {
          active.set({ scaleY: Math.max(20, Number(patch.targetHeight) || 20) / baseH });
        }
      }
      delete patch.targetWidth;
      delete patch.targetHeight;
    }

    if (active instanceof Textbox && patch.text !== undefined && active.isEditing) {
      active.exitEditing();
    }

    active.set(patch);
    active.setCoords();
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function editOrAddTextForShape(shapeObj?: FabricObject | null) {
    const fc = fabricRef.current;
    const shape = shapeObj || fc?.getActiveObject();
    const isDecorativeImg = shape instanceof FabricImage && getMeta(shape, 'mcRoleTag') === 'decorative';
    if (!fc || !shape || shape instanceof Textbox || (shape instanceof FabricImage && !isDecorativeImg) || shape instanceof Group) {
      return;
    }

    const sLeft = shape.left ?? 0;
    const sTop = shape.top ?? 0;
    const sW = shape.getScaledWidth();
    const sH = shape.getScaledHeight();

    // Find any editable Textbox sitting on/inside this shape or pill
    const objs = fc.getObjects();
    let match: Textbox | null = null;
    let bestDist = Infinity;
    for (const o of objs) {
      if (!(o instanceof Textbox) || o.lockMovementX || o.visible === false) continue;
      const cx = (o.left ?? 0) + o.getScaledWidth() / 2;
      const cy = (o.top ?? 0) + o.getScaledHeight() / 2;
      if (cx >= sLeft - 24 && cx <= sLeft + sW + 24 && cy >= sTop - 24 && cy <= sTop + sH + 24) {
        const dist = Math.hypot(cx - (sLeft + sW / 2), cy - (sTop + sH / 2));
        if (dist < bestDist) {
          bestDist = dist;
          match = o;
        }
      }
    }

    if (match) {
      fc.setActiveObject(match);
      match.enterEditing();
      match.selectAll();
      fc.renderAll();
      refreshLayersAndSelection();
      return;
    }

    // Create a centered high-contrast Textbox right inside the shape/pill
    const shapeFill = typeof shape.fill === 'string' ? normalizeHex(shape.fill, '#FACC15') : '#FACC15';
    const fontSize = Math.max(15, Math.min(48, Math.round(sH * 0.45)));
    const tbWidth = Math.max(48, Math.round(sW - 14));
    const tb = new Textbox('EDIT TEXT', {
      originX: 'left',
      originY: 'top',
      left: Math.round(sLeft + (sW - tbWidth) / 2),
      top: Math.round(sTop + Math.max(4, (sH - fontSize * 1.15) / 2)),
      width: tbWidth,
      fontSize,
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 800,
      fill: textColorOn(shapeFill),
      textAlign: 'center',
      lineHeight: 1.15,
    });
    tb.setControlsVisibility({ mt: false, mb: false });
    setMeta(tb, 'mcId', uid());
    setMeta(tb, 'mcRoleTag', 'dish_name');
    setMeta(tb, 'mcName', `${getMeta(shape, 'mcName') || 'Shape'} Text`);
    setMeta(tb, 'mcUppercase', true);

    const shapeIdx = objs.indexOf(shape);
    if (shapeIdx >= 0 && typeof (fc as any).insertAt === 'function') {
      (fc as any).insertAt(shapeIdx + 1, tb);
    } else {
      fc.add(tb);
    }
    fc.setActiveObject(tb);
    tb.enterEditing();
    tb.selectAll();
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function applySeamlessEraseBox(boxX: number, boxY: number, boxW: number, boxH: number) {
    const fc = fabricRef.current;
    if (!fc || boxW < 8 || boxH < 8) return;
    // Snapshot underlying canvas at native 1:1 resolution, sample surrounding border pixels, and interpolate seamless patch
    fc.discardActiveObject();
    const prevZoom = fc.getZoom();
    fc.setZoom(1);
    fc.setDimensions({ width, height });
    fc.renderAll();
    const fullSnapUrl = fc.toDataURL({ format: 'png', multiplier: 1 });
    fc.setZoom(prevZoom);
    fc.setDimensions({ width: Math.round(width * prevZoom), height: Math.round(height * prevZoom) });
    fc.renderAll();

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = fullSnapUrl;
    });

    const sx = Math.max(0, Math.round(boxX));
    const sy = Math.max(0, Math.round(boxY));
    const sw = Math.min(width - sx, Math.round(boxW));
    const sh = Math.min(height - sy, Math.round(boxH));
    if (sw < 4 || sh < 4) return;

    const pad = 6;
    const rx0 = Math.max(0, sx - pad);
    const ry0 = Math.max(0, sy - pad);
    const rx1 = Math.min(width, sx + sw + pad);
    const ry1 = Math.min(height, sy + sh + pad);
    const rw = rx1 - rx0;
    const rh = ry1 - ry0;

    const roiCanvas = document.createElement('canvas');
    roiCanvas.width = rw;
    roiCanvas.height = rh;
    const rctx = roiCanvas.getContext('2d')!;
    rctx.drawImage(img, rx0, ry0, rw, rh, 0, 0, rw, rh);
    const roiData = rctx.getImageData(0, 0, rw, rh);
    const px = roiData.data;

    // Fill inner region using inverse-distance weighted interpolation from the 4 clean border edges
    const ix0 = sx - rx0;
    const iy0 = sy - ry0;
    const ix1 = ix0 + sw - 1;
    const iy1 = iy0 + sh - 1;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const octx = outCanvas.getContext('2d')!;
    const outData = octx.createImageData(sw, sh);
    const out = outData.data;

    for (let y = 0; y < sh; y++) {
      const ry = iy0 + y;
      const topIdx = (Math.max(0, iy0 - 2) * rw + ix0) * 4;
      const botIdx = (Math.min(rh - 1, iy1 + 2) * rw + ix0) * 4;
      const wyTop = 1 / Math.max(1, y + 1);
      const wyBot = 1 / Math.max(1, sh - y);

      for (let x = 0; x < sw; x++) {
        const rx = ix0 + x;
        const tIdx = topIdx + x * 4;
        const bIdx = botIdx + x * 4;
        const lIdx = (ry * rw + Math.max(0, ix0 - 2)) * 4;
        const rIdx = (ry * rw + Math.min(rw - 1, ix1 + 2)) * 4;

        const wxLeft = 1 / Math.max(1, x + 1);
        const wxRight = 1 / Math.max(1, sw - x);
        const wSum = wyTop + wyBot + wxLeft + wxRight;

        const dst = (y * sw + x) * 4;
        for (let c = 0; c < 3; c++) {
          const val =
            (px[tIdx + c] * wyTop + px[bIdx + c] * wyBot + px[lIdx + c] * wxLeft + px[rIdx + c] * wxRight) / wSum;
          out[dst + c] = Math.round(val);
        }
        out[dst + 3] = 255;
      }
    }
    octx.putImageData(outData, 0, 0);

    const patchUrl = outCanvas.toDataURL('image/png');
    const patchObj = await FabricImage.fromURL(patchUrl);
    patchObj.set({
      originX: 'left',
      originY: 'top',
      left: sx,
      top: sy,
      width: sw,
      height: sh,
    });
    setMeta(patchObj, 'mcId', uid());
    setMeta(patchObj, 'mcRoleTag', 'decorative');
    setMeta(patchObj, 'mcName', 'Seamless Erase Patch');
    setMeta(patchObj, 'mcSrc', patchUrl);
    fc.add(patchObj);
    fc.setActiveObject(patchObj);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function stampMidnightCravingsBranding() {
    const fc = fabricRef.current;
    if (!fc) return;
    let brand = {
      restaurant_name: 'MIDNIGHT CRAVINGS',
      tagline: 'GOOD FOOD · BETTER NIGHTS',
      phone: '75500 33109 / 75500 33209',
      address: 'KKD Nagar, Chennai 6th Block',
      footer: 'OPEN 7PM TO 3AM · FREE DELIVERY WITHIN 3KM',
    };
    try {
      const res = await fetch('/api/branding', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        if (d.branding) {
          brand = {
            restaurant_name: (d.branding.restaurant_name || brand.restaurant_name).toUpperCase(),
            tagline: d.branding.tagline || brand.tagline,
            phone: d.branding.phone || brand.phone,
            address: d.branding.address || brand.address,
            footer: d.branding.footer || brand.footer,
          };
        }
      }
    } catch {
      // use Midnight Cravings defaults cleanly
    }

    const headerBg = new Rect({
      originX: 'left',
      originY: 'top',
      left: Math.round(width * 0.08),
      top: 28,
      width: Math.round(width * 0.84),
      height: 112,
      rx: 20,
      ry: 20,
      fill: '#09090B',
      stroke: '#FACC15',
      strokeWidth: 3,
      opacity: 0.94,
    });
    setMeta(headerBg, 'mcId', uid());
    setMeta(headerBg, 'mcName', 'MC Header Bar');
    setMeta(headerBg, 'mcRoleTag', 'decorative');

    const headerTxt = new Textbox(brand.restaurant_name, {
      originX: 'left',
      originY: 'top',
      left: Math.round(width * 0.1),
      top: 42,
      width: Math.round(width * 0.8),
      fontSize: Math.round(width * 0.058),
      fontFamily: 'Bebas Neue, sans-serif',
      fontWeight: 700,
      fill: '#FACC15',
      textAlign: 'center',
      lineHeight: 1.05,
    });
    headerTxt.setControlsVisibility({ mt: false, mb: false });
    setMeta(headerTxt, 'mcId', uid());
    setMeta(headerTxt, 'mcName', 'Midnight Cravings Title');
    setMeta(headerTxt, 'mcRoleTag', 'brand_name');

    const footerBg = new Rect({
      originX: 'left',
      originY: 'top',
      left: 36,
      top: height - 134,
      width: width - 72,
      height: 102,
      rx: 18,
      ry: 18,
      fill: '#09090B',
      stroke: '#FACC15',
      strokeWidth: 2,
      opacity: 0.95,
    });
    setMeta(footerBg, 'mcId', uid());
    setMeta(footerBg, 'mcName', 'MC Contact Bar');
    setMeta(footerBg, 'mcRoleTag', 'decorative');

    const footerTxt = new Textbox(`ORDER NOW: ${brand.phone}\n${brand.address} · ${brand.footer}`, {
      originX: 'left',
      originY: 'top',
      left: 56,
      top: height - 118,
      width: width - 112,
      fontSize: Math.max(20, Math.round(width * 0.023)),
      fontFamily: 'Montserrat, sans-serif',
      fontWeight: 800,
      fill: '#FFFFFF',
      textAlign: 'center',
      lineHeight: 1.32,
    });
    footerTxt.setControlsVisibility({ mt: false, mb: false });
    setMeta(footerTxt, 'mcId', uid());
    setMeta(footerTxt, 'mcName', 'MC Contact Info');
    setMeta(footerTxt, 'mcRoleTag', 'brand_contact');

    fc.add(headerBg, headerTxt, footerBg, footerTxt);
    fc.setActiveObject(headerTxt);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function addBrushLabelBanner() {
    const fc = fabricRef.current;
    if (!fc) return;
    const ribbonW = 280;
    const ribbonH = 58;
    const left = Math.round((width - ribbonW) / 2);
    const top = Math.round(height * 0.45);
    const ribbon = await FabricImage.fromURL('/assets/ribbons/brush_yellow.webp', { crossOrigin: 'anonymous' });
    ribbon.set({
      originX: 'left',
      originY: 'top',
      left,
      top,
      scaleX: ribbonW / (ribbon.width || ribbonW),
      scaleY: ribbonH / (ribbon.height || ribbonH),
      angle: -2,
    });
    setMeta(ribbon, 'mcId', uid());
    setMeta(ribbon, 'mcName', 'Yellow Brush Banner');
    setMeta(ribbon, 'mcRoleTag', 'decorative');
    setMeta(ribbon, 'mcSrc', '/assets/ribbons/brush_yellow.webp');
    setMeta(ribbon, 'mcFit', 'contain');

    const tb = new Textbox('DISH NAME', {
      originX: 'left',
      originY: 'top',
      left: left + 22,
      top: top + 12,
      width: ribbonW - 44,
      fontSize: 30,
      fontFamily: 'Bebas Neue, sans-serif',
      fontWeight: 700,
      fill: '#09090B',
      textAlign: 'center',
      angle: -2,
    });
    tb.setControlsVisibility({ mt: false, mb: false });
    setMeta(tb, 'mcId', uid());
    setMeta(tb, 'mcName', 'Dish Label');
    setMeta(tb, 'mcRoleTag', 'dish_name');

    fc.add(ribbon, tb);
    fc.setActiveObject(tb);
    tb.enterEditing();
    tb.selectAll();
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function fitActiveImageIntoCircle() {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject();
    if (!fc || !(active instanceof FabricImage)) return;

    const imgCx = (active.left ?? 0) + active.getScaledWidth() / 2;
    const imgCy = (active.top ?? 0) + active.getScaledHeight() / 2;

    const shapes = fc
      .getObjects()
      .filter(
        (o) =>
          o !== active &&
          !(o instanceof FabricImage) &&
          !(o instanceof Textbox) &&
          !o.lockMovementX &&
          o.visible !== false
      );

    // Prefer Ellipse/Circle shapes first, picking nearest center to the image
    const ellipseShapes = shapes.filter((o) => o instanceof Ellipse || o instanceof Circle);
    const pool = ellipseShapes.length > 0 ? ellipseShapes : shapes;

    let targetShape: FabricObject | null = null;
    let bestDist = Infinity;
    for (const s of pool) {
      const cx = (s.left ?? 0) + s.getScaledWidth() / 2;
      const cy = (s.top ?? 0) + s.getScaledHeight() / 2;
      const d = Math.hypot(cx - imgCx, cy - imgCy);
      if (d < bestDist) {
        bestDist = d;
        targetShape = s;
      }
    }

    const orig = active.getOriginalSize();
    const natW = orig.width || active.width || 600;
    const natH = orig.height || active.height || 600;

    if (targetShape) {
      const targetW = targetShape.getScaledWidth();
      const targetH = targetShape.getScaledHeight();
      const size = Math.max(40, Math.min(targetW, targetH));
      const pad = Math.min(10, Math.round(size * 0.035));
      const innerSize = Math.max(24, size - pad * 2);
      const coverScale = Math.max(innerSize / natW, innerSize / natH);
      const cropSize = innerSize / coverScale;

      active.set({
        originX: 'left',
        originY: 'top',
        left: (targetShape.left ?? 0) + (targetW - innerSize) / 2,
        top: (targetShape.top ?? 0) + (targetH - innerSize) / 2,
        angle: targetShape.angle ?? 0,
        cropX: Math.max(0, (natW - cropSize) / 2),
        cropY: Math.max(0, (natH - cropSize) / 2),
        width: cropSize,
        height: cropSize,
        scaleX: coverScale,
        scaleY: coverScale,
        clipPath: new Circle({
          radius: cropSize / 2,
          left: 0,
          top: 0,
          originX: 'center',
          originY: 'center',
        }),
        dirty: true,
      });
      setMeta(active, 'mcMaskShape', 'circle');
      active.setCoords();

      const shapeIdx = fc.getObjects().indexOf(targetShape);
      const imgIdx = fc.getObjects().indexOf(active);
      if (shapeIdx >= 0 && imgIdx !== shapeIdx + 1) {
        const destIdx = imgIdx < shapeIdx ? shapeIdx : shapeIdx + 1;
        fc.moveObjectTo(active, destIdx);
      }
    } else {
      // No circle shape present yet: create a circular crop of the same min side
      const size = Math.max(60, Math.min(active.getScaledWidth(), active.getScaledHeight()));
      const coverScale = Math.max(size / natW, size / natH);
      const cropSize = size / coverScale;
      active.set({
        cropX: Math.max(0, (natW - cropSize) / 2),
        cropY: Math.max(0, (natH - cropSize) / 2),
        width: cropSize,
        height: cropSize,
        scaleX: coverScale,
        scaleY: coverScale,
        clipPath: new Circle({
          radius: cropSize / 2,
          left: 0,
          top: 0,
          originX: 'center',
          originY: 'center',
        }),
        dirty: true,
      });
      setMeta(active, 'mcMaskShape', 'circle');
      active.setCoords();
    }

    fc.setActiveObject(active);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function deleteSelected() {
    const fc = fabricRef.current;
    if (!fc) return;
    const actives = fc.getActiveObjects().filter((o) => !o.lockMovementX);
    if (actives.length === 0) return;
    for (const obj of actives) fc.remove(obj);
    fc.discardActiveObject();
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function duplicateSelected() {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject();
    if (!fc || !active) return;
    const cloned = await active.clone(CUSTOM_KEYS);
    cloned.set({ left: (active.left ?? 0) + 28, top: (active.top ?? 0) + 28 });
    setMeta(cloned, 'mcId', uid());
    fc.add(cloned);
    fc.setActiveObject(cloned);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function copySelected() {
    const fc = fabricRef.current;
    if (!fc) return;
    const active = fc.getActiveObject();
    if (!active) return;
    const items = fc.getActiveObjects().filter((o) => !o.lockMovementX);
    if (items.length === 0) return;

    if (active instanceof ActiveSelection && items.length > 1) {
      fc.discardActiveObject();
      clipboardRef.current = await Promise.all(items.map((item) => item.clone(CUSTOM_KEYS)));
      const restored = new ActiveSelection(items, { canvas: fc });
      fc.setActiveObject(restored);
      fc.renderAll();
    } else {
      clipboardRef.current = [await items[0].clone(CUSTOM_KEYS)];
    }
    clipboardPasteStepRef.current = 1;
  }

  async function pasteClipboard() {
    const fc = fabricRef.current;
    if (!fc || clipboardRef.current.length === 0) return;
    const step = clipboardPasteStepRef.current;
    const offset = step * 24;
    const pasted: FabricObject[] = [];
    for (const srcObj of clipboardRef.current) {
      const cloned = await srcObj.clone(CUSTOM_KEYS);
      cloned.set({
        left: (srcObj.left ?? 0) + offset,
        top: (srcObj.top ?? 0) + offset,
      });
      setMeta(cloned, 'mcId', uid());
      fc.add(cloned);
      pasted.push(cloned);
    }
    clipboardPasteStepRef.current = step + 1;
    if (pasted.length === 1) {
      fc.setActiveObject(pasted[0]);
    } else if (pasted.length > 1) {
      fc.setActiveObject(new ActiveSelection(pasted, { canvas: fc }));
    }
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function groupOrUngroup() {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject();
    if (!fc || !active) return;
    if (active instanceof ActiveSelection) {
      const grp = new Group(active.getObjects(), { canvas: fc });
      setMeta(grp, 'mcId', uid());
      setMeta(grp, 'mcName', 'Group');
      for (const item of active.getObjects()) fc.remove(item);
      fc.add(grp);
      fc.setActiveObject(grp);
    } else if (active instanceof Group) {
      const items = active.removeAll();
      fc.remove(active);
      for (const item of items) fc.add(item);
      const sel = new ActiveSelection(items, { canvas: fc });
      fc.setActiveObject(sel);
    }
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function selectLayerById(id: string) {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = fc.getObjects().find((o) => getMeta(o, 'mcId') === id);
    if (obj && !obj.lockMovementX) {
      fc.setActiveObject(obj);
      fc.renderAll();
      refreshLayersAndSelection();
    }
  }

  function toggleLayerProp(id: string, prop: 'visible' | 'locked') {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = fc.getObjects().find((o) => getMeta(o, 'mcId') === id);
    if (!obj) return;
    if (prop === 'visible') {
      obj.set({ visible: obj.visible === false });
    } else {
      const nextLock = !obj.lockMovementX;
      obj.set({
        lockMovementX: nextLock,
        lockMovementY: nextLock,
        lockScalingX: nextLock,
        lockScalingY: nextLock,
        lockRotation: nextLock,
        hasControls: !nextLock,
        selectable: !nextLock,
        evented: !nextLock,
      });
    }
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function moveActiveOrder(where: 'forward' | 'backward' | 'front' | 'back') {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject();
    if (!fc || !active) return;
    if (where === 'forward') fc.bringObjectForward(active);
    else if (where === 'backward') fc.sendObjectBackwards(active);
    else if (where === 'front') fc.bringObjectToFront(active);
    else {
      // Keep canvas background shape at bottom if present
      fc.sendObjectToBack(active);
      const objs = fc.getObjects();
      const bgObj = objs.find((o) => getMeta(o, 'mcRoleTag') === 'background');
      if (bgObj && bgObj !== active) fc.sendObjectToBack(bgObj);
    }
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  function moveLayerOrder(id: string, dir: 'up' | 'down') {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = fc.getObjects().find((o) => getMeta(o, 'mcId') === id);
    if (!obj) return;
    if (dir === 'up') fc.bringObjectForward(obj);
    else fc.sendObjectBackwards(obj);
    fc.renderAll();
    refreshLayersAndSelection();
    pushHistory();
  }

  async function applyTemplate(tpl: TemplateRow) {
    const fc = fabricRef.current;
    if (!fc) return;
    if (!window.confirm(`Replace current canvas with template "${tpl.name}"?`)) return;
    fc.clear();
    const bg = tpl.layout?.backgroundColor || '#09090B';
    setWidth(tpl.width);
    setHeight(tpl.height);
    setBgColor(bg);
    fc.setZoom(zoom);
    fc.setDimensions({ width: Math.round(tpl.width * zoom), height: Math.round(tpl.height * zoom) });
    fc.backgroundColor = bg;
    if (
      tpl.layout?.fabricJson &&
      (tpl.layout.fabricJson as any).mcOriginLeft === true &&
      Array.isArray((tpl.layout.fabricJson as any).objects)
    ) {
      await fc.loadFromJSON(tpl.layout.fabricJson);
      fc.backgroundColor = bg;
    } else {
      for (const el of tpl.layout?.elements || []) {
        const fo = await elementToFabricObject(el);
        if (fo) fc.add(fo);
      }
    }
    fc.renderAll();
    setDirty(true);
    refreshLayersAndSelection();
    pushHistory();
  }

  function doExport(format: 'png' | 'jpg') {
    if (!fabricRef.current) return;
    const dataUrl = renderAtNativeScale(format === 'png' ? 'png' : 'jpeg', 0.96, exportScale);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${title.replace(/[^a-zA-Z0-9-_ ]/g, '') || 'poster'}_${Math.round(width * exportScale)}x${Math.round(height * exportScale)}.${format}`;
    a.click();
    setExportOpen(false);
  }

  function openPreview() {
    if (!fabricRef.current) return;
    setPreviewUrl(renderAtNativeScale('png', 1, 1));
  }

  async function applySchedule() {
    if (!scheduleDate) return;
    const res = await fetch(`/api/posters/${entityId}/schedule`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publishAt: new Date(scheduleDate).toISOString(), timezone }),
    });
    if (!res.ok) {
      window.alert('Could not schedule poster.');
      return;
    }
    setPublishAt(new Date(scheduleDate).toISOString());
    setScheduleOpen(false);
  }

  async function generateCopy() {
    setCopyBusy(true);
    setCopyError(null);
    setCopyResults(null);
    try {
      const res = await fetch('/api/ai/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dish_name: copyDish || selectedProps?.text || '',
          price: copyPrice,
          discount: copyDiscount,
          tone: copyTone,
          category,
        }),
      });
      const data = await res.json();
      if (!res.ok) setCopyError(data.error || 'AI copywriting service unavailable.');
      else setCopyResults(data);
    } catch {
      setCopyError('Could not connect to AI copywriter service.');
    }
    setCopyBusy(false);
  }

  if (loading) {
    return (
      <AppShell fullBleed>
        <div className="flex items-center justify-center py-40">
          <Loader2 className="h-8 w-8 animate-spin text-yellow-500" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell fullBleed>
      <div className="flex flex-col h-[calc(100vh-3.5rem)] lg:h-screen bg-zinc-100">
        {/* Top Studio Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-950 text-white border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="text-zinc-300 hover:text-white hover:bg-zinc-800"
              onClick={() => router.push(mode === 'poster' ? '/posters' : '/templates')}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Input
              className="w-48 sm:w-64 bg-zinc-900 border-zinc-700 text-white font-semibold h-8"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
            />
            {mode === 'poster' && (
              <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v as PosterStatus);
                  setDirty(true);
                }}
              >
                <SelectTrigger className="w-24 h-8 bg-zinc-900 border-zinc-700 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="final">Final</SelectItem>
                </SelectContent>
              </Select>
            )}
            {dirty ? (
              <Badge className="bg-amber-500/20 text-amber-300 border-0 text-[11px]">unsaved</Badge>
            ) : lastSavedLabel ? (
              <span className="text-[11px] text-zinc-400 hidden md:inline">{lastSavedLabel}</span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-zinc-300 hover:text-white hover:bg-zinc-800"
              disabled={!canUndo}
              onClick={undo}
              title="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-zinc-300 hover:text-white hover:bg-zinc-800"
              disabled={!canRedo}
              onClick={redo}
              title="Redo"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-zinc-300 hover:text-white hover:bg-zinc-800"
              onClick={openPreview}
            >
              <Eye className="h-4 w-4 mr-1.5" /> Preview
            </Button>
            {mode === 'poster' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-zinc-300 hover:text-white hover:bg-zinc-800"
                onClick={() => setScheduleOpen(true)}
              >
                <CalendarClock className="h-4 w-4 mr-1.5" />
                {publishAt ? new Date(publishAt).toLocaleDateString() : 'Schedule'}
              </Button>
            )}
            {mode === 'poster' && sourceTemplateId && (
              <label
                className="flex items-center gap-1.5 px-2.5 h-8 rounded-md bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200 cursor-pointer select-none"
                title="When checked, clicking Save also updates this design's card on the Templates page"
              >
                <input
                  type="checkbox"
                  checked={syncTemplateOnSave}
                  onChange={(e) => setSyncTemplateOnSave(e.target.checked)}
                  className="accent-yellow-400"
                />
                Update Template Card
              </label>
            )}
            {mode === 'poster' && !sourceTemplateId && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-zinc-300 hover:text-white hover:bg-zinc-800"
                onClick={() => void saveAsNewTemplate()}
                disabled={saving}
                title="Add this design into the Templates listing"
              >
                <LayoutTemplate className="h-3.5 w-3.5 mr-1.5" /> Save to Templates
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-8 border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800"
              onClick={() => void handleSave(false)}
              disabled={saving}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
              Save
            </Button>
            <Button
              size="sm"
              className="h-8 bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              onClick={() => setExportOpen(true)}
            >
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export
            </Button>
          </div>
        </div>

        {recoveryNotice && (
          <div className="bg-amber-100 border-b border-amber-300 px-4 py-1.5 flex items-center justify-between text-xs text-amber-950">
            <span>{recoveryNotice}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="h-6 text-xs" onClick={restoreLocalDraft}>
                <RotateCcw className="h-3 w-3 mr-1" /> Restore draft
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 text-xs"
                onClick={() => {
                  localStorage.removeItem(recoveryKey);
                  setRecoveryNotice(null);
                }}
              >
                Dismiss
              </Button>
            </div>
          </div>
        )}

        {/* 3-Column Studio Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[270px_1fr_290px] min-h-0 overflow-hidden">
          {/* LEFT SIDEBAR: Elements, Templates, Food Library, Backgrounds, Layers */}
          <aside className="bg-white border-r border-zinc-200 flex flex-col min-h-0 overflow-y-auto p-3">
            <Tabs defaultValue="add" className="w-full">
              <TabsList className="grid w-full grid-cols-4 h-8 text-xs">
                <TabsTrigger value="add" className="text-xs px-1">Add</TabsTrigger>
                <TabsTrigger value="tpl" className="text-xs px-1">Templates</TabsTrigger>
                <TabsTrigger value="bg" className="text-xs px-1">Canvas</TabsTrigger>
                <TabsTrigger value="layers" className="text-xs px-1">Layers</TabsTrigger>
              </TabsList>

              <TabsContent value="add" className="space-y-3 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Text blocks</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => addTextPreset('Headline', 'MIDNIGHT SPECIAL', 74, '#FFFFFF', 800)}>
                    <Type className="h-3.5 w-3.5 mr-1" /> Headline
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addTextPreset('Price Tag', '₹199', 64, '#FACC15', 900)}>
                    <Type className="h-3.5 w-3.5 mr-1" /> Price
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addTextPreset('Offer Text', 'FLAT 25% OFF TONIGHT', 34, '#FACC15', 800)}>
                    <Type className="h-3.5 w-3.5 mr-1" /> Offer
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addTextPreset('Body Text', 'Served fresh till 3 AM', 28, '#E4E4E7', 500)}>
                    <Type className="h-3.5 w-3.5 mr-1" /> Body
                  </Button>
                </div>

                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 pt-1">Photos & Assets</p>
                <div className="grid grid-cols-1 gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => document.getElementById('studio-img-up')?.click()}>
                    <ImageIcon className="h-3.5 w-3.5 mr-1.5" /> Upload photo from device
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLibraryReplaceMode('add');
                      setLibraryOpen(true);
                    }}
                  >
                    <Library className="h-3.5 w-3.5 mr-1.5" /> Pick from Food Library
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-yellow-300 bg-yellow-50/70 hover:bg-yellow-100 text-zinc-900"
                    onClick={() => setMenuOpen(true)}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5 mr-1.5 text-yellow-700" /> Menu Dish &amp; Price ({MENU_CATALOG.length})
                  </Button>
                </div>
                <input
                  id="studio-img-up"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleDeviceImage(f, 'add');
                    e.target.value = '';
                  }}
                />

                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 pt-1">Shapes &amp; Brush Banners</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => void addBrushLabelBanner()}>
                    <Type className="h-3.5 w-3.5 mr-1" /> Brush Label
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addShapePreset('ellipse')}>
                    <CircleIcon className="h-3.5 w-3.5 mr-1" /> Circle
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addShapePreset('rect')}>
                    <Square className="h-3.5 w-3.5 mr-1" /> Box
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addShapePreset('badge')}>
                    Pill
                  </Button>
                </div>

                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Reuse Other Poster Tools (Free)
                  </p>
                  <Button
                    variant={eraseMode ? 'default' : 'outline'}
                    size="sm"
                    className={`w-full justify-start text-xs ${eraseMode ? 'bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold' : 'bg-white'}`}
                    onClick={() => {
                      setEraseMode((v) => !v);
                      setPanMode(false);
                    }}
                  >
                    <Eraser className="h-3.5 w-3.5 mr-1.5" />
                    {eraseMode ? 'Drag box on poster to erase...' : 'Erase Old Name / Logo / Price'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs bg-white"
                    onClick={() => void stampMidnightCravingsBranding()}
                  >
                    <BadgeCheck className="h-3.5 w-3.5 mr-1.5 text-yellow-600" /> Stamp Midnight Cravings
                  </Button>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full bg-zinc-950 text-yellow-400 hover:bg-zinc-800"
                  onClick={() => setCopyOpen(true)}
                >
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Promotional Copy Helper
                </Button>
              </TabsContent>

              <TabsContent value="tpl" className="space-y-2 pt-3">
                <p className="text-xs text-zinc-500">Apply a Midnight Cravings template layout:</p>
                {templates.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => void applyTemplate(t)}
                    className="w-full text-left rounded-lg border border-zinc-200 px-3 py-2 hover:border-yellow-400 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <LayoutTemplate className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                      <span className="text-xs font-medium text-zinc-900 truncate">{t.name}</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{t.category} · {t.width}×{t.height}</p>
                  </button>
                ))}
              </TabsContent>

              <TabsContent value="bg" className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Custom dimensions (px)</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={width}
                      onChange={(e) => {
                        const val = Math.max(100, parseInt(e.target.value) || width);
                        setWidth(val);
                        setDirty(true);
                      }}
                    />
                    <span className="text-xs text-zinc-400">×</span>
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={height}
                      onChange={(e) => {
                        const val = Math.max(100, parseInt(e.target.value) || height);
                        setHeight(val);
                        setDirty(true);
                      }}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Background color</Label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={normalizeHex(bgColor, '#09090B')}
                      onChange={(e) => {
                        setBgColor(e.target.value);
                        setDirty(true);
                      }}
                      className="h-8 w-12 rounded border border-zinc-300 cursor-pointer"
                    />
                    <div className="flex gap-1">
                      {['#09090B', '#18181B', '#FACC15', '#FFFFFF', '#7C2D12'].map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => {
                            setBgColor(swatch);
                            setDirty(true);
                          }}
                          className="h-6 w-6 rounded border border-zinc-300"
                          style={{ backgroundColor: swatch }}
                          title={swatch}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="layers" className="space-y-1.5 pt-3">
                {layers.map((l) => (
                  <div
                    key={l.id}
                    onClick={() => selectLayerById(l.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs cursor-pointer ${
                      selectedProps?.id === l.id ? 'border-yellow-500 bg-yellow-50' : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <Layers className="h-3 w-3 text-zinc-400 shrink-0" />
                    <span className="flex-1 truncate font-medium text-zinc-800">{l.label}</span>
                    <button onClick={(e) => { e.stopPropagation(); toggleLayerProp(l.id, 'visible'); }} className="p-0.5 text-zinc-500 hover:text-zinc-900">
                      {l.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); toggleLayerProp(l.id, 'locked'); }} className="p-0.5 text-zinc-500 hover:text-zinc-900">
                      {l.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); moveLayerOrder(l.id, 'up'); }} className="p-0.5 text-zinc-500 hover:text-zinc-900">
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); moveLayerOrder(l.id, 'down'); }} className="p-0.5 text-zinc-500 hover:text-zinc-900">
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {layers.length === 0 && (
                  <p className="text-xs text-zinc-400 text-center py-6">No layers yet.</p>
                )}
              </TabsContent>
            </Tabs>
          </aside>

          {/* CENTER CANVAS WORKSPACE */}
          <div
            className="relative flex flex-col items-center justify-center bg-zinc-200/80 overflow-auto p-6"
            onPointerDown={(e) => {
              if (!panMode) return;
              panningRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!panMode || !panningRef.current.active) return;
              const container = e.currentTarget;
              container.scrollLeft -= e.clientX - panningRef.current.lastX;
              container.scrollTop -= e.clientY - panningRef.current.lastY;
              panningRef.current.lastX = e.clientX;
              panningRef.current.lastY = e.clientY;
            }}
            onPointerUp={() => {
              panningRef.current.active = false;
            }}
          >
            {/* Floating Zoom / Grid / Pan controls */}
            <div className="mb-3 flex items-center gap-1.5 rounded-full bg-zinc-950 text-white px-3 py-1 text-xs shadow">
              <button onClick={() => setZoom((z) => Math.max(0.15, Number((z - 0.1).toFixed(2))))} className="p-1 hover:text-yellow-400">
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))} className="p-1 hover:text-yellow-400">
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <span className="text-zinc-600">|</span>
              <button
                onClick={() => setSnapToGrid((v) => !v)}
                className={`px-2 py-0.5 rounded-full flex items-center gap-1 ${snapToGrid ? 'bg-yellow-400 text-zinc-950 font-semibold' : 'text-zinc-300'}`}
              >
                <Grid className="h-3 w-3" /> Snap
              </button>
              <button
                onClick={() => setPanMode((v) => !v)}
                className={`px-2 py-0.5 rounded-full flex items-center gap-1 ${panMode ? 'bg-yellow-400 text-zinc-950 font-semibold' : 'text-zinc-300'}`}
              >
                <Hand className="h-3 w-3" /> Pan
              </button>
            </div>

            <div
              ref={canvasBoxRef}
              className={`relative shadow-2xl border border-zinc-300 bg-zinc-950 ${eraseMode ? 'cursor-crosshair select-none' : ''}`}
              onPointerDown={(e) => {
                if (!eraseMode || !canvasBoxRef.current) return;
                e.stopPropagation();
                const rect = canvasBoxRef.current.getBoundingClientRect();
                const sx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                const sy = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
                eraseDragRef.current = { startX: sx, startY: sy };
                setErasePreview({ left: sx, top: sy, width: 0, height: 0 });
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!eraseMode || !eraseDragRef.current || !canvasBoxRef.current) return;
                const rect = canvasBoxRef.current.getBoundingClientRect();
                const cx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                const cy = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
                const s = eraseDragRef.current;
                setErasePreview({
                  left: Math.min(s.startX, cx),
                  top: Math.min(s.startY, cy),
                  width: Math.abs(cx - s.startX),
                  height: Math.abs(cy - s.startY),
                });
              }}
              onPointerUp={() => {
                if (!eraseMode || !eraseDragRef.current) return;
                const box = erasePreview;
                eraseDragRef.current = null;
                setErasePreview(null);
                setEraseMode(false);
                if (box && box.width >= 6 && box.height >= 6) {
                  void applySeamlessEraseBox(box.left / zoom, box.top / zoom, box.width / zoom, box.height / zoom);
                }
              }}
            >
              <canvas ref={canvasElRef} className={eraseMode ? 'pointer-events-none' : ''} />
              {erasePreview && (
                <div
                  className="absolute border-2 border-dashed border-yellow-400 bg-yellow-400/20 pointer-events-none"
                  style={{
                    left: erasePreview.left,
                    top: erasePreview.top,
                    width: erasePreview.width,
                    height: erasePreview.height,
                  }}
                />
              )}
            </div>
          </div>

          {/* RIGHT SIDEBAR: Object Properties */}
          <aside className="bg-white border-l border-zinc-200 p-4 overflow-y-auto space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Properties</p>
            {!selectedProps ? (
              <p className="text-sm text-zinc-500 py-8 text-center">
                Click any text, food image, or shape on the canvas to edit its styling and position.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedProps.type === 'multi' ? (
                  <Button variant="outline" size="sm" className="w-full" onClick={groupOrUngroup}>
                    <Combine className="h-4 w-4 mr-1.5" /> Group selected layers
                  </Button>
                ) : selectedProps.type === 'group' ? (
                  <Button variant="outline" size="sm" className="w-full" onClick={groupOrUngroup}>
                    <Ungroup className="h-4 w-4 mr-1.5" /> Ungroup layers
                  </Button>
                ) : null}

                {selectedProps.type === 'text' && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Text content</Label>
                      <Textarea
                        rows={3}
                        placeholder="Type words here..."
                        value={selectedProps.text ?? ''}
                        onChange={(e) => updateActiveObject({ text: e.target.value })}
                      />
                      <p className="text-[11px] text-zinc-500">
                        Type in the box above or double-click any text / pill on the poster to edit directly.
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => {
                          setCopyDish(selectedProps.text || '');
                          setCopyOpen(true);
                        }}
                      >
                        <Wand2 className="h-3.5 w-3.5 mr-1.5" /> AI copywriter
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Font</Label>
                        <Select
                          value={selectedProps.fontFamily}
                          onValueChange={(v) => updateActiveObject({ fontFamily: v })}
                        >
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {FONT_OPTIONS.map((f) => (
                              <SelectItem key={f} value={f}>{FONT_LABELS[f] ?? f}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Weight</Label>
                        <Select
                          value={String(selectedProps.fontWeight ?? 700)}
                          onValueChange={(v) => updateActiveObject({ fontWeight: parseInt(v) })}
                        >
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="400">Regular</SelectItem>
                            <SelectItem value="600">Semibold</SelectItem>
                            <SelectItem value="700">Bold</SelectItem>
                            <SelectItem value="800">Extra bold</SelectItem>
                            <SelectItem value="900">Black</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Size: {selectedProps.fontSize}px</Label>
                      <Slider
                        min={12}
                        max={260}
                        step={2}
                        value={[selectedProps.fontSize ?? 40]}
                        onValueChange={(v) => updateActiveObject({ fontSize: v[0] })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Text color</Label>
                        <input
                          type="color"
                          value={normalizeHex(selectedProps.fill || '#FFFFFF')}
                          onChange={(e) => updateActiveObject({ fill: e.target.value })}
                          className="h-8 w-full rounded border border-zinc-300 cursor-pointer"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Align</Label>
                        <Select
                          value={selectedProps.textAlign ?? 'left'}
                          onValueChange={(v) => updateActiveObject({ textAlign: v })}
                        >
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="left">Left</SelectItem>
                            <SelectItem value="center">Center</SelectItem>
                            <SelectItem value="right">Right</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Letter spacing</Label>
                        <Slider
                          min={-40}
                          max={300}
                          step={10}
                          value={[selectedProps.charSpacing ?? 0]}
                          onValueChange={(v) => updateActiveObject({ charSpacing: v[0] })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Line height</Label>
                        <Slider
                          min={0.9}
                          max={2.2}
                          step={0.05}
                          value={[selectedProps.lineHeight ?? 1.2]}
                          onValueChange={(v) => updateActiveObject({ lineHeight: v[0] })}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs">Highlight background</Label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={normalizeHex(selectedProps.textBackgroundColor || '#000000')}
                          onChange={(e) => updateActiveObject({ backgroundColor: e.target.value })}
                          className="h-7 w-10 rounded border border-zinc-300"
                        />
                        {selectedProps.textBackgroundColor && (
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => updateActiveObject({ backgroundColor: '' })}>
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {selectedProps.type === 'image' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" size="sm" onClick={() => document.getElementById('studio-replace-img')?.click()}>
                        <Upload className="h-3.5 w-3.5 mr-1" /> Replace
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setLibraryReplaceMode('replace');
                          setLibraryOpen(true);
                        }}
                      >
                        <Library className="h-3.5 w-3.5 mr-1" /> Food library
                      </Button>
                    </div>
                    <input
                      id="studio-replace-img"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleDeviceImage(f, 'replace');
                        e.target.value = '';
                      }}
                    />
                    <div className="space-y-1">
                      <Label className="text-xs">Image mask</Label>
                      <Select
                        value={selectedProps.maskShape ?? 'none'}
                        onValueChange={(v) => updateActiveObject({ maskShape: v })}
                      >
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Rectangle (None)</SelectItem>
                          <SelectItem value="rounded">Rounded corners</SelectItem>
                          <SelectItem value="circle">Circle mask</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      size="sm"
                      onClick={fitActiveImageIntoCircle}
                      className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold text-xs"
                    >
                      <CircleIcon className="h-3.5 w-3.5 mr-1.5" /> Fit Image Inside Circle
                    </Button>
                    <div className="space-y-1.5 rounded-lg border border-zinc-200 p-2 bg-zinc-50/70">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs">Resize image ({selectedProps.width}px)</Label>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => updateActiveObject({ scaleFactor: 0.85 })}
                          >
                            -15%
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => updateActiveObject({ scaleFactor: 1.15 })}
                          >
                            +15%
                          </Button>
                        </div>
                      </div>
                      <Slider
                        min={40}
                        max={Math.max(width, height)}
                        step={4}
                        value={[Math.min(Math.max(40, selectedProps.width), Math.max(width, height))]}
                        onValueChange={(v) => {
                          const nextW = v[0];
                          const ratio = selectedProps.width > 0 ? nextW / selectedProps.width : 1;
                          updateActiveObject({
                            targetWidth: nextW,
                            targetHeight: Math.max(40, Math.round(selectedProps.height * ratio)),
                          });
                        }}
                      />
                    </div>
                  </div>
                )}

                {selectedProps.type === 'shape' && (
                  <div className="space-y-2.5">
                    <Button
                      size="sm"
                      onClick={() => editOrAddTextForShape()}
                      className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold text-xs"
                    >
                      <Type className="h-3.5 w-3.5 mr-1.5" /> Edit / Add Words in This Box
                    </Button>
                    <div className="rounded-lg border border-yellow-300 bg-yellow-50/70 p-2.5 space-y-2">
                      <Label className="text-xs font-semibold text-zinc-900">Put image inside this shape</Label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-white text-xs"
                          onClick={() => document.getElementById('studio-fill-shape-img')?.click()}
                        >
                          <Upload className="h-3 w-3 mr-1" /> Upload
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-white text-xs"
                          onClick={() => {
                            setLibraryReplaceMode('fill_shape');
                            setLibraryOpen(true);
                          }}
                        >
                          <Library className="h-3 w-3 mr-1" /> Food Library
                        </Button>
                      </div>
                      <input
                        id="studio-fill-shape-img"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleDeviceImage(f, 'fill_shape');
                          e.target.value = '';
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Fill color</Label>
                      <input
                        type="color"
                        value={normalizeHex(selectedProps.fill || '#FACC15')}
                        onChange={(e) => updateActiveObject({ fill: e.target.value })}
                        className="h-8 w-full rounded border border-zinc-300 cursor-pointer"
                      />
                    </div>
                    {selectedProps.rx !== undefined && (
                      <div className="space-y-1">
                        <Label className="text-xs">Corner radius: {selectedProps.rx}px</Label>
                        <Slider
                          min={0}
                          max={160}
                          value={[selectedProps.rx]}
                          onValueChange={(v) => updateActiveObject({ rx: v[0] })}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Common Transform & Effects */}
                <div className="pt-2 border-t border-zinc-200 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">X</Label>
                      <Input
                        type="number"
                        className="h-7 text-xs"
                        value={selectedProps.left}
                        onChange={(e) => updateActiveObject({ left: Number(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Y</Label>
                      <Input
                        type="number"
                        className="h-7 text-xs"
                        value={selectedProps.top}
                        onChange={(e) => updateActiveObject({ top: Number(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Width (px)</Label>
                      <Input
                        type="number"
                        min={20}
                        className="h-7 text-xs"
                        value={selectedProps.width}
                        onChange={(e) => updateActiveObject({ targetWidth: Number(e.target.value) || 20 })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Height (px)</Label>
                      <Input
                        type="number"
                        min={20}
                        className="h-7 text-xs"
                        value={selectedProps.height}
                        onChange={(e) => updateActiveObject({ targetHeight: Number(e.target.value) || 20 })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Opacity: {Math.round(selectedProps.opacity * 100)}%</Label>
                    <Slider
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={[selectedProps.opacity]}
                      onValueChange={(v) => updateActiveObject({ opacity: v[0] })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Rotation: {selectedProps.angle}°</Label>
                    <Slider
                      min={-180}
                      max={180}
                      value={[selectedProps.angle]}
                      onValueChange={(v) => updateActiveObject({ angle: v[0] })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Border width</Label>
                      <Input
                        type="number"
                        min={0}
                        max={24}
                        className="h-7 text-xs"
                        value={selectedProps.strokeWidth ?? 0}
                        onChange={(e) =>
                          updateActiveObject({
                            strokeWidth: Number(e.target.value) || 0,
                            stroke: selectedProps.stroke || '#FACC15',
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Shadow blur</Label>
                      <Input
                        type="number"
                        min={0}
                        max={60}
                        className="h-7 text-xs"
                        value={selectedProps.shadowBlur ?? 0}
                        onChange={(e) =>
                          updateActiveObject({
                            shadowBlur: Number(e.target.value) || 0,
                            shadowColor: selectedProps.shadowColor || 'rgba(0,0,0,0.55)',
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <Label className="text-xs">Layer order (front / back)</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => moveActiveOrder('forward')}>
                        <ArrowUp className="h-3 w-3 mr-1" /> Bring Forward
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => moveActiveOrder('backward')}>
                        <ArrowDown className="h-3 w-3 mr-1" /> Send Backward
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => moveActiveOrder('front')}>
                        Bring to Front
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => moveActiveOrder('back')}>
                        Send to Back
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Button variant="outline" size="sm" onClick={() => void duplicateSelected()}>
                      <Copy className="h-3.5 w-3.5 mr-1" /> Duplicate
                    </Button>
                    <Button variant="outline" size="sm" className="text-red-600" onClick={deleteSelected}>
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Preview Dialog */}
      <Dialog open={Boolean(previewUrl)} onOpenChange={(v) => !v && setPreviewUrl(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Poster Preview — {title} ({width}×{height})</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Poster preview" className="max-h-[75vh] mx-auto rounded-lg shadow-lg" />
          )}
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>High-Resolution Export</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Export resolution scale</Label>
              <Select value={String(exportScale)} onValueChange={(v) => setExportScale(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1x ({width} × {height} px)</SelectItem>
                  <SelectItem value="2">2x High-Res ({width * 2} × {height * 2} px)</SelectItem>
                  <SelectItem value="3">3x Print ({width * 3} × {height * 3} px)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={() => doExport('png')}
                className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              >
                <Download className="h-4 w-4 mr-2" /> Download PNG
              </Button>
              <Button onClick={() => doExport('jpg')} variant="outline">
                <Download className="h-4 w-4 mr-2" /> Download JPG
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Schedule Dialog */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Poster</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Publish date & time</Label>
              <Input type="datetime-local" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Timezone</Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                  <SelectItem value="Asia/Colombo">Asia/Colombo</SelectItem>
                  <SelectItem value="Asia/Dubai">Asia/Dubai</SelectItem>
                  <SelectItem value="UTC">UTC</SelectItem>
                  <SelectItem value="America/New_York">America/New_York</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-zinc-500">
              Creates a scheduled publishing reminder record. Direct Instagram/Facebook publishing requires configuring social platform integrations.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={applySchedule}
                disabled={!scheduleDate}
                className="flex-1 bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" /> Set schedule
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Food Library Picker */}
      <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {libraryReplaceMode === 'replace'
                ? 'Replace photo from Food Library'
                : libraryReplaceMode === 'fill_shape'
                ? 'Insert Food Library photo inside shape'
                : 'Add photo from Food Library'}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col sm:flex-row gap-2 pb-2">
            <Input
              placeholder="Search dishes by name or tag..."
              value={librarySearch}
              onChange={(e) => setLibrarySearch(e.target.value)}
              className="flex-1"
            />
            <Select value={libraryCategory} onValueChange={setLibraryCategory}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {Array.from(new Set(foodImages.map((i) => i.category || 'General'))).map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-y-auto flex-1 pr-1">
            {foodImages.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 text-center">
                Food Library is empty. Upload dish photography under Food Library first.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {foodImages
                  .filter((img) => {
                    if (libraryCategory !== 'all' && (img.category || 'General') !== libraryCategory) return false;
                    if (librarySearch.trim()) {
                      const q = librarySearch.trim().toLowerCase();
                      const matchName = img.name.toLowerCase().includes(q);
                      const matchTag = (img.tags || []).some((t) => t.toLowerCase().includes(q));
                      if (!matchName && !matchTag) return false;
                    }
                    return true;
                  })
                  .map((img) => (
                    <button
                      key={img.id}
                      onClick={() => {
                        void addOrReplaceImage(img.url, img.name, img.id, libraryReplaceMode);
                        setLibraryOpen(false);
                      }}
                      className="rounded-lg border border-zinc-200 overflow-hidden hover:border-yellow-400 transition-colors text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt={img.name} loading="lazy" className="aspect-square w-full object-cover" />
                      <p className="truncate text-xs font-medium text-zinc-800 px-2 py-1.5">{img.name}</p>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Midnight Cravings Menu Catalog Picker (189 Dishes) */}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-yellow-600" />
              Insert Dish &amp; Price from Menu ({MENU_CATALOG.length} Dishes)
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col sm:flex-row gap-2 pb-1">
            <Input
              placeholder="Search any dish (e.g. Shawarma, Biryani, Naan, Momo)..."
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              className="flex-1"
            />
            <Select value={menuCategory} onValueChange={setMenuCategory}>
              <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories ({MENU_CATEGORIES.length})</SelectItem>
                {MENU_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
            <div className="flex items-center gap-1.5">
              {(['all', 'veg', 'nonveg'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setMenuVegFilter(f)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                    menuVegFilter === f
                      ? 'bg-zinc-950 text-yellow-400 border-zinc-950'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  {f === 'all' ? 'All' : f === 'veg' ? 'Veg Only' : 'Non-Veg Only'}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={menuIncludePhoto}
                onChange={(e) => setMenuIncludePhoto(e.target.checked)}
                className="rounded border-zinc-300"
              />
              Also add dish photo to canvas
            </label>
          </div>
          <div className="overflow-y-auto flex-1 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MENU_CATALOG.filter((dish) => {
                if (menuCategory !== 'all' && dish.category !== menuCategory) return false;
                if (menuVegFilter === 'veg' && !dish.veg) return false;
                if (menuVegFilter === 'nonveg' && dish.veg) return false;
                if (menuSearch.trim()) {
                  const q = menuSearch.trim().toLowerCase();
                  if (!dish.name.toLowerCase().includes(q) && !dish.category.toLowerCase().includes(q)) {
                    return false;
                  }
                }
                return true;
              }).map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => {
                    void insertMenuDish(dish);
                    setMenuOpen(false);
                  }}
                  className="flex items-center gap-3 rounded-lg border border-zinc-200 p-2 hover:border-yellow-400 hover:bg-yellow-50/40 transition-colors text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={dish.imageUrl}
                    alt={dish.name}
                    loading="lazy"
                    className="h-12 w-12 rounded-md object-cover shrink-0 bg-zinc-900"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                          dish.veg ? 'bg-emerald-600' : 'bg-red-600'
                        }`}
                      />
                      <p className="text-xs font-semibold text-zinc-900 truncate">{dish.name}</p>
                    </div>
                    <p className="text-[11px] text-zinc-500 truncate">{dish.category}</p>
                  </div>
                  <span className="text-sm font-extrabold text-zinc-950 bg-yellow-300/80 px-2 py-0.5 rounded shrink-0">
                    {dish.price}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Promotional Copywriter Dialog */}
      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>AI Promotional Copywriter</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Dish name</Label>
                <Input value={copyDish} onChange={(e) => setCopyDish(e.target.value)} placeholder="Spicy Chicken Burger" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Price (optional)</Label>
                <Input value={copyPrice} onChange={(e) => setCopyPrice(e.target.value)} placeholder="₹199" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Discount / Offer</Label>
                <Input value={copyDiscount} onChange={(e) => setCopyDiscount(e.target.value)} placeholder="Buy 1 Get 1" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tone</Label>
                <Input value={copyTone} onChange={(e) => setCopyTone(e.target.value)} placeholder="Bold, late-night" />
              </div>
            </div>
            <Button
              onClick={generateCopy}
              disabled={copyBusy}
              className="w-full bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
            >
              {copyBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
              Generate grounded suggestions
            </Button>

            {copyError && (
              <p className="text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded-md px-3 py-2">
                {copyError}
              </p>
            )}

            {copyResults && (
              <div className="space-y-3 pt-2">
                {(['headlines', 'slogans', 'descriptions', 'discount_messages', 'ctas'] as const).map((group) => {
                  const list = copyResults[group] || [];
                  if (list.length === 0) return null;
                  return (
                    <div key={group} className="space-y-1">
                      <p className="text-xs font-semibold uppercase text-zinc-500">{group.replace('_', ' ')}</p>
                      {list.map((line, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            if (selectedProps?.type === 'text') {
                              updateActiveObject({ text: line });
                            } else {
                              addTextPreset('AI Copy', line, group === 'headlines' ? 68 : 34, '#FFFFFF');
                            }
                            setCopyOpen(false);
                          }}
                          className="block w-full text-left text-sm rounded-lg border border-zinc-200 px-3 py-2 hover:border-yellow-400 hover:bg-yellow-50/40"
                        >
                          {line}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
