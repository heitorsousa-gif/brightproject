package br.com.brightbee.meumod.client;

import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.PlayerSkinWidget;
import net.minecraft.client.gui.components.StringWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Tela para escolher a skin da turma, com prévia 3D (arraste o boneco para girar). */
public class SkinSelectScreen extends Screen {
	private final Screen anterior;

	public SkinSelectScreen(Screen anterior) {
		super(Component.literal("Escolha sua skin"));
		this.anterior = anterior;
	}

	@Override
	protected void init() {
		int centro = this.width / 2;
		addRenderableWidget(new StringWidget(centro - this.font.width(this.title) / 2, 14,
				this.font.width(this.title), 12, this.title, this.font));

		int alturaPrevia = Math.min(170, this.height - 80);
		PlayerSkinWidget previa = new PlayerSkinWidget(alturaPrevia * 2 / 3, alturaPrevia,
				this.minecraft.getEntityModels(), () -> Skins.previa(Skins.atual()));
		previa.setX(centro - 20 - alturaPrevia * 2 / 3);
		previa.setY(36);
		addRenderableWidget(previa);

		int y = 40;
		for (Skins.Opcao opcao : Skins.TODAS) {
			boolean escolhida = opcao == Skins.atual();
			Component nome = Component.literal(escolhida ? "» " + opcao.nome() + " «" : opcao.nome());
			addRenderableWidget(Button.builder(nome, b -> {
				Skins.escolher(opcao);
				rebuildWidgets();
			}).bounds(centro + 10, y, 130, 20).build());
			y += 24;
		}

		addRenderableWidget(Button.builder(Component.literal("Pronto"), b -> onClose())
				.bounds(centro - 60, this.height - 30, 120, 20).build());
	}

	@Override
	public void onClose() {
		this.minecraft.setScreenAndShow(this.anterior);
	}
}
